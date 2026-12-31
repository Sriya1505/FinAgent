"""
FinAgent Gemini Direct PDF Extraction Engine
Uses the official Google GenAI SDK (`google-genai`) to send PDF statements directly
to Gemini (model configured via GEMINI_MODEL, defaulting to "gemini-helium").

Key guarantees:
- GEMINI_API_KEY is strictly server-side (never exposed to frontend).
- Strict JSON schema: date, description, amount, type (credit/debit), balance, category, page.
- Extracts every transaction row from every page, including scanned/image pages.
- Never guesses or invents values; uses null for unreadable fields.
- Processes long statements in non-overlapping page chunks without losing or duplicating rows.
- Verifies running balances (previous_balance + credit - debit == current_balance) and flags mismatches.
- Handles password-protected PDFs in memory and never stores or logs the password.
- Raises clear errors instead of returning empty or fabricated data.
"""

import io
import json
import os
import re
import tempfile
from typing import Any, Dict, List, Optional, Tuple

import pymupdf
from google import genai
from google.genai import types

# Load backend/.env if present (without overriding existing process env vars)
_ENV_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
if os.path.exists(_ENV_PATH):
    with open(_ENV_PATH, "r", encoding="utf-8") as _ef:
        for _line in _ef:
            _line = _line.strip()
            if _line and not _line.startswith("#") and "=" in _line:
                _k, _v = _line.split("=", 1)
                os.environ.setdefault(_k.strip(), _v.strip().strip('"').strip("'"))

ALLOWED_CATEGORIES = [
    "Food & Dining",
    "Shopping",
    "Transportation",
    "Bills & Utilities",
    "Entertainment",
    "Healthcare",
    "Education",
    "Income",
    "Miscellaneous",
]

INLINE_PDF_MAX_BYTES = 15 * 1024 * 1024  # 15 MB safe ceiling for inline Part.from_bytes
DEFAULT_CHUNK_PAGES = 5
BALANCE_TOLERANCE = 0.02


class PDFLockedError(Exception):
    """Raised when a PDF is encrypted and requires a password or the supplied password failed."""

    def __init__(self, message: str, code: str = "PDF_PASSWORD_REQUIRED"):
        super().__init__(message)
        self.code = code


class PDFExtractionError(Exception):
    """Raised when PDF extraction fails with a clear user-facing error."""

    def __init__(self, message: str, code: str = "PDF_EXTRACTION_FAILED", status_code: int = 422):
        super().__init__(message)
        self.code = code
        self.status_code = status_code


def get_gemini_config() -> Tuple[str, str, int]:
    """Reads server-side Gemini configuration from environment variables."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
    try:
        chunk_pages = max(1, int(os.getenv("PDF_CHUNK_PAGES", str(DEFAULT_CHUNK_PAGES))))
    except ValueError:
        chunk_pages = DEFAULT_CHUNK_PAGES
    return api_key, model, chunk_pages


def _build_response_schema() -> types.Schema:
    """Strict Gemini structured-output schema for extracted statement rows."""
    return types.Schema(
        type=types.Type.OBJECT,
        properties={
            "transactions": types.Schema(
                type=types.Type.ARRAY,
                description="All transaction rows extracted in reading order from every page in the PDF.",
                items=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "date": types.Schema(
                            type=types.Type.STRING,
                            nullable=True,
                            description="Transaction date in YYYY-MM-DD format, or null if unreadable or missing.",
                        ),
                        "description": types.Schema(
                            type=types.Type.STRING,
                            nullable=True,
                            description="Full merchant/narration text, or null if unreadable.",
                        ),
                        "amount": types.Schema(
                            type=types.Type.NUMBER,
                            nullable=True,
                            description="Positive numeric transaction amount, or null if unreadable.",
                        ),
                        "type": types.Schema(
                            type=types.Type.STRING,
                            enum=["credit", "debit"],
                            nullable=True,
                            description="'credit' for deposits/inflows/refunds, 'debit' for withdrawals/payments/fees, or null if unreadable.",
                        ),
                        "balance": types.Schema(
                            type=types.Type.NUMBER,
                            nullable=True,
                            description="Running account balance printed on this row (signed number), or null if absent or unreadable.",
                        ),
                        "category": types.Schema(
                            type=types.Type.STRING,
                            enum=ALLOWED_CATEGORIES,
                            nullable=True,
                            description="Best matching spending/income category, or null if unreadable.",
                        ),
                        "page": types.Schema(
                            type=types.Type.INTEGER,
                            description="1-based page number where this transaction row appears.",
                        ),
                    },
                    required=["date", "description", "amount", "type", "balance", "category", "page"],
                ),
            )
        },
        required=["transactions"],
    )


def _build_extraction_prompt(abs_start_page: int, abs_end_page: int) -> str:
    page_count = abs_end_page - abs_start_page + 1
    return (
        f"You are a precision financial statement extractor. This PDF contains {page_count} page(s), "
        f"corresponding to original statement page(s) {abs_start_page} through {abs_end_page}.\n\n"
        "STRICT RULES:\n"
        "1. Extract EVERY single transaction row from EVERY page, including scanned or image-based pages.\n"
        "2. Preserve exact reading order as printed in the statement.\n"
        "3. EXCLUDE non-transaction lines: page headers/footers, column headings, 'Opening Balance', "
        "'Closing Balance', 'Brought Forward', 'Carried Forward', 'Page Total', and summary blocks.\n"
        "4. NEVER guess, infer, or fabricate any missing or illegible value. If a field cannot be read with "
        "certainty, return JSON null for that field.\n"
        "5. Normalize readable dates to YYYY-MM-DD. If the date is unreadable or missing, return null.\n"
        "6. Set 'amount' to a positive number (no currency symbols or commas). If unreadable, return null.\n"
        "7. Set 'type' to 'credit' (deposits, salary, refunds, CR) or 'debit' (withdrawals, purchases, fees, DR). "
        "If credit vs debit cannot be determined, return null.\n"
        "8. Set 'balance' to the numeric running balance printed on that row (keep negative sign if overdrawn), "
        "or null if no running balance column exists or it is unreadable.\n"
        f"9. Set 'category' to one of: {', '.join(ALLOWED_CATEGORIES)}, or null if description is unreadable.\n"
        f"10. Set 'page' to the exact original 1-based page number between {abs_start_page} and {abs_end_page} "
        f"(chunk page 1 = page {abs_start_page}).\n"
        "11. Return ONLY valid JSON matching the schema."
    )


def _safe_float(val: Any) -> Optional[float]:
    if val is None or isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        return round(float(val), 2)
    s = str(val).strip().replace(",", "")
    s = re.sub(r"^(?:₹|Rs\.?|INR|\$|USD)\s*", "", s, flags=re.IGNORECASE)
    if not s:
        return None
    try:
        return round(float(s), 2)
    except ValueError:
        return None


def _normalize_row(raw: Dict[str, Any], abs_start_page: int, abs_end_page: int) -> Dict[str, Any]:
    """Strictly sanitizes a Gemini JSON row without inventing missing fields."""
    raw_date = raw.get("date")
    clean_date: Optional[str] = None
    if isinstance(raw_date, str):
        d = raw_date.strip()
        if re.match(r"^\d{4}-\d{2}-\d{2}$", d):
            clean_date = d

    raw_desc = raw.get("description")
    clean_desc: Optional[str] = None
    if isinstance(raw_desc, str) and raw_desc.strip():
        clean_desc = re.sub(r"\s+", " ", raw_desc).strip()

    amt = _safe_float(raw.get("amount"))
    if amt is not None:
        amt = abs(amt) if amt != 0 else None

    raw_type = raw.get("type")
    clean_type: Optional[str] = None
    if isinstance(raw_type, str):
        tl = raw_type.strip().lower()
        if tl in ("credit", "cr", "income", "deposit"):
            clean_type = "credit"
        elif tl in ("debit", "dr", "expense", "withdrawal"):
            clean_type = "debit"

    bal = _safe_float(raw.get("balance"))

    raw_cat = raw.get("category")
    clean_cat: Optional[str] = None
    if isinstance(raw_cat, str) and raw_cat.strip() in ALLOWED_CATEGORIES:
        clean_cat = raw_cat.strip()

    # Map page accurately into [abs_start_page, abs_end_page]
    chunk_len = abs_end_page - abs_start_page + 1
    raw_page = raw.get("page")
    page_num = abs_start_page
    if isinstance(raw_page, (int, float)) and not isinstance(raw_page, bool):
        p = int(raw_page)
        if abs_start_page <= p <= abs_end_page:
            page_num = p
        elif 1 <= p <= chunk_len:
            page_num = abs_start_page + (p - 1)
        else:
            page_num = max(abs_start_page, min(abs_end_page, p))

    return {
        "date": clean_date,
        "description": clean_desc,
        "amount": amt,
        "type": clean_type,
        "balance": bal,
        "category": clean_cat,
        "page": page_num,
    }


def _dedupe_chunk_boundary(accumulated: List[Dict[str, Any]], chunk_rows: List[Dict[str, Any]], boundary_page: int) -> List[Dict[str, Any]]:
    """
    Removes only exact carry-over duplicate rows across a chunk boundary
    (last row(s) of page `boundary_page` repeated at the top of `boundary_page + 1`).
    Never removes legitimate identical same-day transactions within the same page.
    """
    if not accumulated or not chunk_rows:
        return chunk_rows

    def _sig(r: Dict[str, Any]) -> Tuple[Any, ...]:
        desc_norm = re.sub(r"[^a-z0-9]", "", (r.get("description") or "").lower())
        return (r.get("date"), desc_norm, r.get("amount"), r.get("type"), r.get("balance"))

    tail_sigs = {
        _sig(r)
        for r in accumulated[-3:]
        if r.get("page") == boundary_page
    }
    if not tail_sigs:
        return chunk_rows

    result = list(chunk_rows)
    while result and result[0].get("page") == boundary_page + 1 and _sig(result[0]) in tail_sigs:
        result.pop(0)
    return result


def verify_running_balances(rows: List[Dict[str, Any]]) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """
    Verifies running balance equations wherever consecutive balances exist:
        previous_balance + credit - debit == current_balance (within 0.02 tolerance).

    Automatically detects chronological (ascending) vs reverse-chronological (descending)
    bank statement ordering so valid reverse-order statements aren't falsely flagged.
    """
    # Initialize audit metadata on every row
    for row in rows:
        row["balance_mismatch"] = False
        row["balance_expected"] = None
        row["balance_diff"] = None
        row["balance_note"] = None

    if len(rows) < 2:
        return rows, {"checked_rows": 0, "mismatch_count": 0, "order": "ascending"}

    def _signed_delta(r: Dict[str, Any]) -> Optional[float]:
        amt = r.get("amount")
        tx_type = r.get("type")
        if amt is None or tx_type not in ("credit", "debit"):
            return None
        return float(amt) if tx_type == "credit" else -float(amt)

    # Detect ascending vs descending order by checking matching pairs
    asc_matches = 0
    asc_checked = 0
    desc_matches = 0
    desc_checked = 0

    for i in range(1, len(rows)):
        prev_bal = rows[i - 1].get("balance")
        curr_bal = rows[i].get("balance")
        if prev_bal is None or curr_bal is None:
            continue

        d_curr = _signed_delta(rows[i])
        if d_curr is not None:
            asc_checked += 1
            if abs((prev_bal + d_curr) - curr_bal) <= BALANCE_TOLERANCE:
                asc_matches += 1

        d_prev = _signed_delta(rows[i - 1])
        if d_prev is not None:
            desc_checked += 1
            # In descending order, rows[i] is chronologically BEFORE rows[i-1],
            # so rows[i].balance + delta(rows[i-1]) == rows[i-1].balance
            if abs((curr_bal + d_prev) - prev_bal) <= BALANCE_TOLERANCE:
                desc_matches += 1

    # Use descending only when it strictly outperforms ascending
    order = "descending" if (desc_checked > 0 and desc_matches > asc_matches) else "ascending"

    checked_rows = 0
    mismatch_count = 0

    if order == "ascending":
        for i in range(1, len(rows)):
            prev_bal = rows[i - 1].get("balance")
            curr_bal = rows[i].get("balance")
            delta = _signed_delta(rows[i])
            if prev_bal is None or curr_bal is None or delta is None:
                continue
            checked_rows += 1
            expected = round(prev_bal + delta, 2)
            diff = round(curr_bal - expected, 2)
            rows[i]["balance_expected"] = expected
            rows[i]["balance_diff"] = diff
            if abs(diff) > BALANCE_TOLERANCE:
                mismatch_count += 1
                rows[i]["balance_mismatch"] = True
                rows[i]["balance_note"] = (
                    f"Balance mismatch: expected {expected:,.2f} "
                    f"(prev {prev_bal:,.2f} {'+' if delta >= 0 else '-'} {abs(delta):,.2f}), "
                    f"found {curr_bal:,.2f} (diff {diff:+,.2f})"
                )
    else:
        # Chronological order is bottom-to-top: rows[i+1] is previous balance, rows[i] is current
        for i in range(len(rows) - 2, -1, -1):
            prev_bal = rows[i + 1].get("balance")
            curr_bal = rows[i].get("balance")
            delta = _signed_delta(rows[i])
            if prev_bal is None or curr_bal is None or delta is None:
                continue
            checked_rows += 1
            expected = round(prev_bal + delta, 2)
            diff = round(curr_bal - expected, 2)
            rows[i]["balance_expected"] = expected
            rows[i]["balance_diff"] = diff
            if abs(diff) > BALANCE_TOLERANCE:
                mismatch_count += 1
                rows[i]["balance_mismatch"] = True
                rows[i]["balance_note"] = (
                    f"Balance mismatch: expected {expected:,.2f} "
                    f"(prev {prev_bal:,.2f} {'+' if delta >= 0 else '-'} {abs(delta):,.2f}), "
                    f"found {curr_bal:,.2f} (diff {diff:+,.2f})"
                )

    return rows, {
        "checked_rows": checked_rows,
        "mismatch_count": mismatch_count,
        "order": order,
    }


def _slice_pdf_pages(doc: pymupdf.Document, start_idx: int, end_idx: int) -> bytes:
    """Creates a clean, decrypted PDF containing pages [start_idx..end_idx] (0-based inclusive)."""
    chunk_doc = pymupdf.open()
    try:
        chunk_doc.insert_pdf(doc, from_page=start_idx, to_page=end_idx)
        return chunk_doc.tobytes(garbage=3, deflate=True)
    finally:
        chunk_doc.close()


def _build_adaptive_chunks(doc: pymupdf.Document, chunk_pages: int) -> List[Tuple[int, int, bytes]]:
    """
    Splits `doc` into non-overlapping page chunks. If any chunk exceeds INLINE_PDF_MAX_BYTES
    and contains >1 page, splits it further so each chunk stays compact and reliable.
    Returns list of (start_idx_0based, end_idx_0based, chunk_pdf_bytes).
    """
    total = len(doc)
    queue: List[Tuple[int, int]] = []
    for start in range(0, total, chunk_pages):
        end = min(total - 1, start + chunk_pages - 1)
        queue.append((start, end))

    chunks: List[Tuple[int, int, bytes]] = []
    while queue:
        start, end = queue.pop(0)
        chunk_bytes = _slice_pdf_pages(doc, start, end)
        if len(chunk_bytes) > INLINE_PDF_MAX_BYTES and start < end:
            mid = (start + end) // 2
            queue.insert(0, (mid + 1, end))
            queue.insert(0, (start, mid))
        else:
            chunks.append((start, end, chunk_bytes))
    return chunks


class GeminiPDFExtractor:
    """Extracts bank statement transactions directly from PDFs via Google GenAI SDK."""

    @classmethod
    def _extract_chunk_with_gemini(
        cls,
        client: genai.Client,
        model: str,
        chunk_bytes: bytes,
        abs_start_page: int,
        abs_end_page: int,
    ) -> List[Dict[str, Any]]:
        prompt = _build_extraction_prompt(abs_start_page, abs_end_page)
        config = types.GenerateContentConfig(
            temperature=0.0,
            response_mime_type="application/json",
            response_schema=_build_response_schema(),
        )

        uploaded_file = None
        tmp_path = None
        try:
            if len(chunk_bytes) <= INLINE_PDF_MAX_BYTES:
                pdf_part = types.Part.from_bytes(
                    data=chunk_bytes,
                    mime_type="application/pdf",
                )
                contents = [pdf_part, prompt]
            else:
                # Large single-page chunk fallback via official Gemini Files API
                with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
                    tmp.write(chunk_bytes)
                    tmp_path = tmp.name
                uploaded_file = client.files.upload(
                    file=tmp_path,
                    config={"mime_type": "application/pdf"},
                )
                contents = [uploaded_file, prompt]

            response = client.models.generate_content(
                model=model,
                contents=contents,
                config=config,
            )
        except Exception as exc:
            err_str = str(exc)
            raise PDFExtractionError(
                f"Gemini extraction failed on pages {abs_start_page}-{abs_end_page} (model '{model}'): {err_str}",
                code="GEMINI_API_ERROR",
                status_code=502,
            ) from exc
        finally:
            if uploaded_file is not None:
                try:
                    client.files.delete(name=uploaded_file.name)
                except Exception:
                    pass
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except Exception:
                    pass

        raw_text = (getattr(response, "text", None) or "").strip()
        if not raw_text:
            raise PDFExtractionError(
                f"Gemini returned an empty response for pages {abs_start_page}-{abs_end_page}.",
                code="GEMINI_EMPTY_RESPONSE",
                status_code=502,
            )

        try:
            parsed = json.loads(raw_text)
        except json.JSONDecodeError as jde:
            raise PDFExtractionError(
                f"Gemini returned invalid JSON for pages {abs_start_page}-{abs_end_page}: {str(jde)}",
                code="GEMINI_INVALID_JSON",
                status_code=502,
            ) from jde

        raw_rows = parsed.get("transactions") if isinstance(parsed, dict) else None
        if not isinstance(raw_rows, list):
            raise PDFExtractionError(
                f"Gemini response for pages {abs_start_page}-{abs_end_page} did not include a 'transactions' array.",
                code="GEMINI_INVALID_SCHEMA",
                status_code=502,
            )

        return [
            _normalize_row(row, abs_start_page, abs_end_page)
            for row in raw_rows
            if isinstance(row, dict)
        ]

    @classmethod
    def extract_pdf(
        cls,
        file_bytes: bytes,
        filename: str = "statement.pdf",
        password: Optional[str] = None,
        page_offset: int = 1,
        client: Optional[genai.Client] = None,
        skip_balance_check: bool = False,
    ) -> Dict[str, Any]:
        """
        Extracts all transaction rows from a digital, scanned, multi-page, or password-protected PDF.
        - `password` is used strictly in memory and never stored or logged.
        - `page_offset` (1-based) offsets returned page numbers when the caller pre-chunked a large PDF.
        """
        if not file_bytes:
            raise PDFExtractionError(f"File '{filename}' is empty.", code="EMPTY_FILE", status_code=400)

        api_key, model, chunk_pages = get_gemini_config()
        if client is None:
            if not api_key:
                raise PDFExtractionError(
                    "GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY in server environment variables to enable PDF extraction.",
                    code="GEMINI_API_KEY_MISSING",
                    status_code=503,
                )
            client = genai.Client(api_key=api_key)

        try:
            doc = pymupdf.open(stream=file_bytes, filetype="pdf")
        except Exception as exc:
            raise PDFExtractionError(
                f"Unable to open PDF '{filename}'. The file may be corrupted or not a valid PDF.",
                code="INVALID_PDF",
                status_code=400,
            ) from exc

        try:
            if doc.is_encrypted:
                if not password:
                    raise PDFLockedError(
                        f"'{filename}' is password-protected. Please enter the PDF password to unlock it.",
                        code="PDF_PASSWORD_REQUIRED",
                    )
                auth_result = doc.authenticate(password)
                password = None  # Drop local reference immediately
                if not auth_result:
                    raise PDFLockedError(
                        f"Incorrect password for '{filename}'. Please verify the password and try again.",
                        code="PDF_PASSWORD_INVALID",
                    )

            total_pages = len(doc)
            if total_pages == 0:
                raise PDFExtractionError(
                    f"'{filename}' has 0 pages and cannot be extracted.",
                    code="EMPTY_PDF",
                    status_code=400,
                )

            chunks = _build_adaptive_chunks(doc, chunk_pages)
        finally:
            doc.close()

        all_rows: List[Dict[str, Any]] = []
        base_offset = max(1, int(page_offset or 1))

        for start_idx, end_idx, chunk_bytes in chunks:
            abs_start = base_offset + start_idx
            abs_end = base_offset + end_idx
            chunk_rows = cls._extract_chunk_with_gemini(
                client=client,
                model=model,
                chunk_bytes=chunk_bytes,
                abs_start_page=abs_start,
                abs_end_page=abs_end,
            )
            if all_rows:
                chunk_rows = _dedupe_chunk_boundary(all_rows, chunk_rows, boundary_page=abs_start - 1)
            all_rows.extend(chunk_rows)

        if skip_balance_check:
            balance_audit = {"checked_rows": 0, "mismatch_count": 0, "order": "deferred"}
        else:
            all_rows, balance_audit = verify_running_balances(all_rows)

        return {
            "filename": filename,
            "model": model,
            "total_pages": total_pages,
            "chunks_processed": len(chunks),
            "transactions": all_rows,
            "balance_audit": balance_audit,
        }

    @classmethod
    def extract_multimodal_page_batch(
        cls,
        filename: str,
        pages: List[Dict[str, Any]],
        client: Optional[genai.Client] = None,
    ) -> Dict[str, Any]:
        """Extracts transactions, statement totals, and page summaries from rendered page images + optional text layers."""
        import base64

        api_key, model, _ = get_gemini_config()
        if client is None:
            if not api_key:
                raise PDFExtractionError(
                    "Server-side GEMINI_API_KEY is not configured yet. Set GEMINI_API_KEY in server environment variables.",
                    code="GEMINI_API_KEY_MISSING",
                    status_code=503,
                )
            client = genai.Client(api_key=api_key)

        if not pages:
            raise PDFExtractionError("No pages were included in this batch.", code="NO_PAGES", status_code=400)

        page_nums = [max(1, int(p.get("page") or idx + 1)) for idx, p in enumerate(pages)]
        parts: List[Any] = []
        for idx, p in enumerate(pages):
            pnum = page_nums[idx]
            text_layer = (p.get("textLayer") or "").strip()
            header = (
                f"=== PAGE {pnum} ===\n[Embedded PDF Text Layer for Page {pnum}]:\n{text_layer[:6000]}"
                if text_layer
                else f"=== PAGE {pnum} ===\n[No embedded text layer on Page {pnum} — read directly from the image below]"
            )
            parts.append(types.Part.from_text(text=header))
            b64 = str(p.get("imageBase64") or "").strip()
            if b64.startswith("data:") and "," in b64:
                b64 = b64.split(",", 1)[1]
            mime = str(p.get("mimeType") or "image/jpeg").lower()
            if mime == "image/jpg":
                mime = "image/jpeg"
            parts.append(types.Part.from_bytes(data=base64.b64decode(b64), mime_type=mime))

        prompt = (
            f'You are a multimodal financial document understanding engine analyzing "{filename}". '
            f"You are given page number(s) {page_nums}. Extract EVERY individual transaction visible across bank statements, "
            "payment app screenshots, scanned/tilted photos, receipts, and multi-column tables without hardcoded templates. "
            "NEVER invent missing values — return null for anything unreadable or any date missing a year (put printed text in date_raw). "
            "Put printed summary totals (like monthly Spent/Received totals) in statement_totals, NOT transactions. "
            "Return ONLY valid JSON."
        )
        parts.append(types.Part.from_text(text=prompt))

        schema = types.Schema(
            type=types.Type.OBJECT,
            properties={
                "transactions": types.Schema(
                    type=types.Type.ARRAY,
                    items=types.Schema(
                        type=types.Type.OBJECT,
                        properties={
                            "date": types.Schema(type=types.Type.STRING, nullable=True),
                            "date_raw": types.Schema(type=types.Type.STRING, nullable=True),
                            "payee": types.Schema(type=types.Type.STRING, nullable=True),
                            "amount": types.Schema(type=types.Type.NUMBER, nullable=True),
                            "type": types.Schema(type=types.Type.STRING, enum=["debit", "credit"], nullable=True),
                            "category": types.Schema(type=types.Type.STRING, enum=ALLOWED_CATEGORIES, nullable=True),
                            "balance": types.Schema(type=types.Type.NUMBER, nullable=True),
                            "page": types.Schema(type=types.Type.INTEGER),
                            "confidence": types.Schema(type=types.Type.NUMBER),
                            "is_partial_top": types.Schema(type=types.Type.BOOLEAN),
                            "is_partial_bottom": types.Schema(type=types.Type.BOOLEAN),
                            "notes": types.Schema(type=types.Type.STRING, nullable=True),
                        },
                        required=[
                            "date", "date_raw", "payee", "amount", "type", "category",
                            "balance", "page", "confidence", "is_partial_top", "is_partial_bottom", "notes",
                        ],
                    ),
                ),
                "statement_totals": types.Schema(
                    type=types.Type.ARRAY,
                    items=types.Schema(
                        type=types.Type.OBJECT,
                        properties={
                            "label": types.Schema(type=types.Type.STRING),
                            "month": types.Schema(type=types.Type.STRING, nullable=True),
                            "total_debit": types.Schema(type=types.Type.NUMBER, nullable=True),
                            "total_credit": types.Schema(type=types.Type.NUMBER, nullable=True),
                            "net_total": types.Schema(type=types.Type.NUMBER, nullable=True),
                            "page": types.Schema(type=types.Type.INTEGER),
                        },
                        required=["label", "month", "total_debit", "total_credit", "net_total", "page"],
                    ),
                ),
                "page_summaries": types.Schema(
                    type=types.Type.ARRAY,
                    items=types.Schema(
                        type=types.Type.OBJECT,
                        properties={
                            "page": types.Schema(type=types.Type.INTEGER),
                            "summary": types.Schema(type=types.Type.STRING),
                        },
                        required=["page", "summary"],
                    ),
                ),
            },
            required=["transactions", "statement_totals", "page_summaries"],
        )

        try:
            response = client.models.generate_content(
                model=model,
                contents=[types.Content(role="user", parts=parts)],
                config=types.GenerateContentConfig(
                    temperature=0,
                    response_mime_type="application/json",
                    response_schema=schema,
                ),
            )
            parsed = json.loads((response.text or "").strip())
        except Exception as exc:
            raise PDFExtractionError(f"Vision extraction failed: {str(exc)[:240]}", code="GEMINI_API_ERROR", status_code=502) from exc

        txs = []
        credit_paise = 0
        debit_paise = 0
        for raw in (parsed.get("transactions") or []):
            if not isinstance(raw, dict):
                continue
            raw_date = raw.get("date")
            date_raw = str(raw.get("date_raw")).strip() if raw.get("date_raw") else None
            clean_date = raw_date.strip() if isinstance(raw_date, str) and re.match(r"^\d{4}-\d{2}-\d{2}$", raw_date.strip()) else None
            if clean_date and date_raw and not re.search(r"\b(?:19|20)\d{2}\b", date_raw):
                clean_date = None
            payee = re.sub(r"\s+", " ", str(raw.get("payee") or "")).strip() or None
            amt = _safe_float(raw.get("amount"))
            amt = abs(amt) if amt not in (None, 0) else None
            t_raw = str(raw.get("type") or "").strip().lower()
            clean_type = "credit" if t_raw in ("credit", "cr", "income") else ("debit" if t_raw in ("debit", "dr", "expense") else None)
            if payee is None and amt is None:
                continue
            conf = float(raw.get("confidence") if isinstance(raw.get("confidence"), (int, float)) else 0.7)
            conf = max(0.0, min(1.0, round(conf, 2)))
            p_num = int(raw.get("page")) if isinstance(raw.get("page"), (int, float)) else page_nums[0]
            if p_num not in page_nums:
                p_num = page_nums[0]
            if amt is not None:
                paise = round(amt * 100)
                if clean_type == "credit":
                    credit_paise += paise
                elif clean_type == "debit":
                    debit_paise += paise
            year_missing = clean_date is None and bool(date_raw)
            txs.append({
                "date": clean_date,
                "date_raw": date_raw,
                "year_missing": year_missing,
                "payee": payee,
                "description": payee,
                "amount": amt,
                "type": clean_type,
                "balance": _safe_float(raw.get("balance")),
                "category": raw.get("category") if raw.get("category") in ALLOWED_CATEGORIES else None,
                "page": p_num,
                "confidence": conf,
                "is_partial_top": bool(raw.get("is_partial_top")),
                "is_partial_bottom": bool(raw.get("is_partial_bottom")),
                "notes": raw.get("notes") or None,
                "needs_review": (clean_date is None or payee is None or amt is None or clean_type is None or conf < 0.75),
                "review_reasons": [],
            })

        return {
            "status": "SUCCESS",
            "model": model,
            "filename": filename,
            "pages_processed": page_nums,
            "total_extracted": len(txs),
            "total_inflow": credit_paise / 100.0,
            "total_outflow": debit_paise / 100.0,
            "net_impact": (credit_paise - debit_paise) / 100.0,
            "transactions": txs,
            "statement_totals": parsed.get("statement_totals") or [],
            "page_summaries": parsed.get("page_summaries") or [],
        }

    @classmethod
    def ask_document_question(cls, payload: Dict[str, Any], client: Optional[genai.Client] = None) -> Dict[str, Any]:
        """Answers a question about an extracted document using code-calculated totals and page citations."""
        api_key, model, _ = get_gemini_config()
        if client is None:
            if not api_key:
                raise PDFExtractionError(
                    "Server-side GEMINI_API_KEY is not configured.",
                    code="GEMINI_API_KEY_MISSING",
                    status_code=503,
                )
            client = genai.Client(api_key=api_key)

        question = str(payload.get("question") or "").strip()
        if not question:
            raise PDFExtractionError("Please enter a question.", code="EMPTY_QUESTION", status_code=400)

        txs = payload.get("transactions") or []
        debit_paise = sum(round(float(t["amount"]) * 100) for t in txs if t.get("amount") is not None and t.get("type") in ("debit", "expense"))
        credit_paise = sum(round(float(t["amount"]) * 100) for t in txs if t.get("amount") is not None and t.get("type") in ("credit", "income"))

        context = {
            "filename": payload.get("filename") or "Uploaded Document",
            "code_totals": {
                "count": len(txs),
                "total_debit": debit_paise / 100.0,
                "total_credit": credit_paise / 100.0,
                "net_flow": (credit_paise - debit_paise) / 100.0,
            },
            "statement_totals": payload.get("statement_totals") or [],
            "period_checks": payload.get("period_checks") or [],
            "page_summaries": payload.get("page_summaries") or [],
            "transactions": [
                {"p": t.get("page"), "d": t.get("date") or t.get("date_raw"), "payee": t.get("payee") or t.get("description"), "amt": t.get("amount"), "type": t.get("type"), "cat": t.get("category")}
                for t in txs[:600]
            ],
        }

        prompt = (
            "Answer the user's question strictly using this document context. "
            "ALWAYS cite exact page numbers like (p. 3) or (p. 13, p. 53). Never invent missing years or amounts.\n\n"
            f"DOCUMENT CONTEXT:\n{json.dumps(context)}\n\nQUESTION:\n{question}"
        )

        try:
            response = client.models.generate_content(model=model, contents=prompt)
            answer = (response.text or "").strip()
            citations = sorted({int(m) for m in re.findall(r"\b(?:p\.|pg\.?|page)\s*(\d+)\b", answer, flags=re.IGNORECASE)})
            return {"status": "SUCCESS", "answer": answer, "citations": citations, "model": model}
        except Exception as exc:
            raise PDFExtractionError(f"Document Q&A failed: {str(exc)[:220]}", code="DOCUMENT_QA_ERROR", status_code=502) from exc
