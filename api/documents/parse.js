import { GoogleGenAI, Type } from '@google/genai';

export const maxDuration = 60;

const ALLOWED_CATEGORIES = [
  'Food & Dining',
  'Shopping',
  'Transportation',
  'Bills & Utilities',
  'Entertainment',
  'Healthcare',
  'Education',
  'Income',
  'Miscellaneous',
];

const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/tiff',
  'image/heic',
  'image/heif',
]);

const MAX_BATCH_PAGES = 5;
const MAX_REQUEST_BYTES = 4.3 * 1024 * 1024; // Stay safely under Vercel's 4.5 MB body limit

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function buildResponseSchema() {
  return {
    type: Type.OBJECT,
    properties: {
      transactions: {
        type: Type.ARRAY,
        description:
          'Every individual transaction row visible across the provided pages, in exact top-to-bottom reading order. Do NOT include period summary cards, column headers, or opening/closing balance lines.',
        items: {
          type: Type.OBJECT,
          properties: {
            date: {
              type: Type.STRING,
              nullable: true,
              description:
                'Full ISO date YYYY-MM-DD ONLY if day, month, AND year are explicitly visible on the page or in a clear period header on the same page. If the year is missing (e.g. "16 November") or relative (e.g. "Yesterday", "5 hours ago") or unreadable, MUST be null.',
            },
            date_raw: {
              type: Type.STRING,
              nullable: true,
              description:
                'Exact date string as printed/shown on the page (e.g. "16 November", "Yesterday", "5 hours ago", "16/11/2026"), or null if no date is visible.',
            },
            payee: {
              type: Type.STRING,
              nullable: true,
              description:
                'Merchant, recipient, sender, or transaction narration exactly as shown (excluding UI prefixes like "Paid to", "Payment to", "Received from"). Null if unreadable.',
            },
            amount: {
              type: Type.NUMBER,
              nullable: true,
              description:
                'Positive numeric transaction amount (no currency symbols or commas). Null if cut off or unreadable.',
            },
            type: {
              type: Type.STRING,
              enum: ['debit', 'credit'],
              nullable: true,
              description:
                '"debit" for money spent/paid/debited/withdrawn/DR, "credit" for money received/deposited/refunded/CR, or null if ambiguous or unreadable.',
            },
            category: {
              type: Type.STRING,
              enum: ALLOWED_CATEGORIES,
              nullable: true,
              description: 'Best matching spending/income category, or null if payee/purpose is unreadable.',
            },
            balance: {
              type: Type.NUMBER,
              nullable: true,
              description:
                'Running account balance printed on this row (keep negative sign if overdrawn), or null if no running balance is shown.',
            },
            page: {
              type: Type.INTEGER,
              description: 'Exact 1-based original page number where this transaction row appears.',
            },
            confidence: {
              type: Type.NUMBER,
              description:
                'Confidence score between 0.0 and 1.0 reflecting visual clarity and certainty of every extracted field on this row.',
            },
            is_partial_top: {
              type: Type.BOOLEAN,
              description:
                'True ONLY if this row is visibly cut off at the top edge of the page (a continuation fragment from the previous page).',
            },
            is_partial_bottom: {
              type: Type.BOOLEAN,
              description:
                'True ONLY if this row is visibly cut off at the bottom edge of the page (missing fields or clipped text that may continue on the next page).',
            },
            notes: {
              type: Type.STRING,
              nullable: true,
              description:
                'Brief factual note if anything is truncated ("..."), blurred, tilted, missing a year, or uncertain. Otherwise null.',
            },
          },
          required: [
            'date',
            'date_raw',
            'payee',
            'amount',
            'type',
            'category',
            'balance',
            'page',
            'confidence',
            'is_partial_top',
            'is_partial_bottom',
            'notes',
          ],
        },
      },
      statement_totals: {
        type: Type.ARRAY,
        description:
          'Any printed summary totals, monthly totals, or statement total blocks shown on these pages (e.g. "November Total: Spent ₹10,613.05, Received ₹10,103", "Total Debits", "Closing Balance"). Empty array if none.',
        items: {
          type: Type.OBJECT,
          properties: {
            label: {
              type: Type.STRING,
              description: 'Printed heading or period label (e.g. "November Total", "Statement Summary").',
            },
            month: {
              type: Type.STRING,
              nullable: true,
              description:
                'Month name (e.g. "November") or YYYY-MM if explicitly shown in the summary label, else null.',
            },
            total_debit: {
              type: Type.NUMBER,
              nullable: true,
              description: 'Printed total spent / debited / withdrawn amount, or null if not shown.',
            },
            total_credit: {
              type: Type.NUMBER,
              nullable: true,
              description: 'Printed total received / credited / deposited amount, or null if not shown.',
            },
            net_total: {
              type: Type.NUMBER,
              nullable: true,
              description: 'Printed net total or closing balance if shown (signed), else null.',
            },
            page: {
              type: Type.INTEGER,
              description: '1-based page number where this summary total appears.',
            },
          },
          required: ['label', 'month', 'total_debit', 'total_credit', 'net_total', 'page'],
        },
      },
      page_summaries: {
        type: Type.ARRAY,
        description:
          'One concise 1-sentence summary per page describing what the page shows (useful for document Q&A with page citations).',
        items: {
          type: Type.OBJECT,
          properties: {
            page: {
              type: Type.INTEGER,
              description: '1-based page number.',
            },
            summary: {
              type: Type.STRING,
              description: 'Concise factual description of the page contents.',
            },
          },
          required: ['page', 'summary'],
        },
      },
    },
    required: ['transactions', 'statement_totals', 'page_summaries'],
  };
}

function buildMultimodalPrompt(pageNumbers, filename) {
  const pageList = pageNumbers.join(', ');
  return (
    `You are a multimodal financial document understanding engine analyzing "${filename}".\n` +
    `You are given ${pageNumbers.length} page(s): page number(s) [${pageList}]. Each page is provided as an image, ` +
    'and may also include an extracted text layer when the PDF has embedded text.\n\n' +
    'DOCUMENT AGNOSTICISM:\n' +
    '- Understand ANY financial layout visually: bank statements, credit card bills, UPI/payment app screenshots ' +
    '(light or dark mode), scanned or tilted photos, paper receipts, invoices, tables, and multi-column layouts.\n' +
    '- Rely on visual layout, alignment, icons, arrows, column headers, and surrounding context together with any text layer.\n\n' +
    'STRICT EXTRACTION RULES:\n' +
    '1. Extract EVERY individual transaction visible on each page in top-to-bottom reading order.\n' +
    '2. EXCLUDE non-transaction items from `transactions`: app chrome, status bars, column headings, "Opening Balance", ' +
    '"Closing Balance", "Brought Forward", "Carried Forward", and period summary cards (like "November Total / Spent / Received"). ' +
    'Instead, capture printed summary totals in `statement_totals`.\n' +
    '3. NEVER invent, guess, or hallucinate any missing value. If any field is missing, obscured, or unreadable, return JSON `null`.\n' +
    '4. DATES — CRITICAL:\n' +
    '   - Set `date` to `YYYY-MM-DD` ONLY when day, month, AND 4-digit year are explicitly visible on the page.\n' +
    '   - If a date has NO year (e.g. "16 November", "08 Oct") or is relative ("Yesterday", "5 hours ago", "Today"), ' +
    '     you MUST set `date` to `null` and put the exact visible text into `date_raw`.\n' +
    '   - NEVER assume or guess the current year.\n' +
    '5. PAYEE: Extract the clean merchant/recipient/narration name into `payee` (strip UI labels like "Paid to", "Payment to", ' +
    '"Requested by", "Received from" while keeping the actual merchant/person name intact). If truncated with "...", keep as shown.\n' +
    '6. AMOUNT & TYPE:\n' +
    '   - Set `amount` to a positive decimal number (strip ₹, Rs., INR, $, commas). If unreadable or clipped off, return `null`.\n' +
    '   - Set `type` to `"debit"` (Paid to, Debited from, Money Spent, DR, withdrawal, purchase, `-`) or ' +
    '     `"credit"` (Received from, Credited to, Money Received, CR, deposit, refund, salary, `+`). If unclear, return `null`.\n' +
    '7. PARTIAL / SPLIT ROWS AT PAGE EDGES:\n' +
    '   - If a transaction row is partially cut off at the very top or bottom edge of a page, still extract what is readable, ' +
    '     use `null` for cut-off fields, and set `is_partial_top: true` or `is_partial_bottom: true`.\n' +
    '   - Ignore tiny decorative sliver stubs at the bottom edge that contain ONLY the words "Paid to" with no payee and no amount.\n' +
    '8. PAGE NUMBER: Always set `page` to the exact original 1-based page number provided in that page\'s header.\n' +
    '9. CONFIDENCE: Assign an honest `confidence` from 0.0 to 1.0 (lower if blurry, tilted, partial, or missing year/fields).\n' +
    `10. CATEGORY: Choose one of [${ALLOWED_CATEGORIES.join(', ')}], or null if payee is unreadable.\n` +
    '11. Return ONLY valid JSON matching the schema.'
  );
}

function safeFloat(val) {
  if (val === null || val === undefined || typeof val === 'boolean') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? Math.round(val * 100) / 100 : null;
  const cleaned = String(val)
    .trim()
    .replace(/,/g, '')
    .replace(/^(?:₹|Rs\.?|INR|\$|USD)\s*/i, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : null;
}

function isStrictIsoDate(val) {
  if (typeof val !== 'string') return false;
  const s = val.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  return true;
}

function normalizeRow(raw, allowedPages) {
  const minPage = Math.min(...allowedPages);
  const maxPage = Math.max(...allowedPages);
  const allowedSet = new Set(allowedPages);

  const rawDateStr = typeof raw.date === 'string' ? raw.date.trim() : null;
  const rawDatePrinted =
    typeof raw.date_raw === 'string' && raw.date_raw.trim()
      ? raw.date_raw.replace(/\s+/g, ' ').trim()
      : null;

  let cleanDate = null;
  let cleanDateRaw = rawDatePrinted;

  if (rawDateStr && isStrictIsoDate(rawDateStr)) {
    // Guard against LLM inventing a year when date_raw clearly has no 4-digit year
    const rawHasYear = cleanDateRaw ? /\b(?:19|20)\d{2}\b/.test(cleanDateRaw) : true;
    if (rawHasYear) {
      cleanDate = rawDateStr;
    } else {
      cleanDate = null;
    }
  } else if (rawDateStr && !cleanDateRaw) {
    cleanDateRaw = rawDateStr;
  }

  let cleanPayee =
    typeof raw.payee === 'string' && raw.payee.trim()
      ? raw.payee.replace(/\s+/g, ' ').trim()
      : null;
  if (cleanPayee) {
    cleanPayee = cleanPayee
      .replace(/^(?:paid to|payment to|received from|requested by)\s*[:\-]?\s*/i, '')
      .trim() || null;
  }

  let amt = safeFloat(raw.amount);
  if (amt !== null) {
    amt = amt === 0 ? null : Math.abs(amt);
  }

  let cleanType = null;
  if (typeof raw.type === 'string') {
    const tl = raw.type.trim().toLowerCase();
    if (['credit', 'cr', 'income', 'deposit', 'received'].includes(tl)) cleanType = 'credit';
    else if (['debit', 'dr', 'expense', 'withdrawal', 'spent', 'paid'].includes(tl)) cleanType = 'debit';
  }

  const bal = safeFloat(raw.balance);
  const cleanCat =
    typeof raw.category === 'string' && ALLOWED_CATEGORIES.includes(raw.category.trim())
      ? raw.category.trim()
      : null;

  let pageNum = allowedPages[0];
  if (typeof raw.page === 'number' && Number.isFinite(raw.page)) {
    const p = Math.trunc(raw.page);
    if (allowedSet.has(p)) {
      pageNum = p;
    } else if (p >= 1 && p <= allowedPages.length) {
      pageNum = allowedPages[p - 1];
    } else {
      pageNum = Math.max(minPage, Math.min(maxPage, p));
    }
  }

  let conf = typeof raw.confidence === 'number' && Number.isFinite(raw.confidence)
    ? Math.max(0, Math.min(1, Math.round(raw.confidence * 100) / 100))
    : 0.7;

  const isPartialTop = Boolean(raw.is_partial_top);
  const isPartialBottom = Boolean(raw.is_partial_bottom);
  const notes = typeof raw.notes === 'string' && raw.notes.trim() ? raw.notes.trim() : null;

  const yearMissing = !cleanDate && Boolean(cleanDateRaw);
  const reviewReasons = [];
  if (yearMissing) reviewReasons.push(`Date missing year (${cleanDateRaw})`);
  else if (!cleanDate) reviewReasons.push('Date unreadable');
  if (!cleanPayee) reviewReasons.push('Payee unreadable');
  if (amt === null) reviewReasons.push('Amount unreadable');
  if (!cleanType) reviewReasons.push('Debit/credit unclear');
  if (conf < 0.75) reviewReasons.push(`Low confidence (${Math.round(conf * 100)}%)`);
  if (isPartialTop || isPartialBottom) reviewReasons.push('Row near page edge');

  return {
    date: cleanDate,
    date_raw: cleanDateRaw,
    year_missing: yearMissing,
    payee: cleanPayee,
    description: cleanPayee,
    amount: amt,
    type: cleanType,
    balance: bal,
    category: cleanCat,
    page: pageNum,
    confidence: conf,
    is_partial_top: isPartialTop,
    is_partial_bottom: isPartialBottom,
    notes,
    needs_review: reviewReasons.length > 0,
    review_reasons: reviewReasons,
  };
}

function normalizeStatementTotal(raw, allowedPages) {
  const allowedSet = new Set(allowedPages);
  let pageNum = allowedPages[0];
  if (typeof raw.page === 'number' && Number.isFinite(raw.page)) {
    const p = Math.trunc(raw.page);
    if (allowedSet.has(p)) pageNum = p;
    else if (p >= 1 && p <= allowedPages.length) pageNum = allowedPages[p - 1];
  }
  const label = typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : 'Statement Summary';
  const month = typeof raw.month === 'string' && raw.month.trim() ? raw.month.trim() : null;
  const totalDebit = safeFloat(raw.total_debit);
  const totalCredit = safeFloat(raw.total_credit);
  const netTotal = safeFloat(raw.net_total);

  if (totalDebit === null && totalCredit === null && netTotal === null) return null;

  return {
    label,
    month,
    total_debit: totalDebit !== null ? Math.abs(totalDebit) : null,
    total_credit: totalCredit !== null ? Math.abs(totalCredit) : null,
    net_total: netTotal,
    page: pageNum,
  };
}

const FALLBACK_VISION_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
];

function buildModelChain(primaryModel) {
  const seen = new Set();
  const chain = [];
  for (const m of [primaryModel, ...FALLBACK_VISION_MODELS]) {
    const clean = String(m || '').trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      chain.push(clean);
    }
  }
  return chain;
}

function isTransientOrFallbackError(err) {
  const status = Number(err?.status || err?.code || 0);
  const lower = String(err?.message || err || '').toLowerCase();
  return (
    status === 503 ||
    status === 429 ||
    status === 500 ||
    status === 504 ||
    status === 404 ||
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('no longer available') ||
    (lower.includes('model') && lower.includes('not found'))
  );
}

function normalizeGeminiError(err) {
  const msg = String(err?.message || err || 'Unknown AI extraction error');
  const lower = msg.toLowerCase();
  if (lower.includes('api key') || lower.includes('api_key') || lower.includes('unauthenticated') || lower.includes('401')) {
    return {
      status: 503,
      code: 'GEMINI_AUTH_ERROR',
      detail: 'The server GEMINI_API_KEY is invalid or unauthorized. Please verify it in Vercel Environment Variables.',
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand') || lower.includes('overloaded')) {
    return {
      status: 503,
      code: 'GEMINI_OVERLOADED',
      detail: 'AI vision is experiencing a brief traffic spike. Retrying automatically...',
    };
  }
  if (lower.includes('quota') || lower.includes('rate limit') || lower.includes('429') || lower.includes('resource_exhausted')) {
    return {
      status: 429,
      code: 'GEMINI_RATE_LIMIT',
      detail: 'AI extraction rate limit reached. Retrying automatically...',
    };
  }
  if (lower.includes('model') && (lower.includes('not found') || lower.includes('404') || lower.includes('no longer available'))) {
    return {
      status: 502,
      code: 'GEMINI_MODEL_NOT_FOUND',
      detail: 'Configured Gemini model is unavailable. Check GEMINI_MODEL in Vercel Environment Variables (recommended: gemini-3.5-flash-lite).',
    };
  }
  if (lower.includes('timeout') || lower.includes('deadline') || lower.includes('504')) {
    return {
      status: 504,
      code: 'GEMINI_TIMEOUT',
      detail: 'This page batch timed out while reading. Retrying automatically...',
    };
  }
  return {
    status: 502,
    code: 'GEMINI_API_ERROR',
    detail: 'The AI vision service encountered a temporary error on this batch. Retrying automatically...',
  };
}

async function runMultimodalBatch(ai, model, filename, pages) {
  const pageNumbers = pages.map((p) => p.page);
  const parts = [];

  for (const p of pages) {
    let header = `=== PAGE ${p.page} ===`;
    if (p.textLayer && p.textLayer.trim()) {
      header += `\n[Embedded PDF Text Layer for Page ${p.page}]:\n${p.textLayer.trim().slice(0, 6000)}`;
    } else {
      header += `\n[No embedded text layer on Page ${p.page} — read directly from the image below]`;
    }
    parts.push({ text: header });
    parts.push({
      inlineData: {
        mimeType: p.mimeType || 'image/jpeg',
        data: p.imageBase64,
      },
    });
  }

  parts.push({ text: buildMultimodalPrompt(pageNumbers, filename) });

  const candidates = buildModelChain(model);
  let response = null;
  let usedModel = model;
  let lastErr = null;

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    try {
      response = await ai.models.generateContent({
        model: candidate,
        contents: [{ role: 'user', parts }],
        config: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: buildResponseSchema(),
        },
      });
      usedModel = candidate;
      break;
    } catch (err) {
      lastErr = err;
      const canFailover = i < candidates.length - 1 && isTransientOrFallbackError(err);
      console.warn(
        `[api/documents/parse] Model ${candidate} failed on pages ${pageNumbers.join(',')}:`,
        String(err?.message || err).slice(0, 160),
        canFailover ? `-> failing over to ${candidates[i + 1]}` : ''
      );
      if (!canFailover) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 450));
    }
  }

  if (!response) {
    throw lastErr || new Error('All configured Gemini vision models were temporarily unavailable.');
  }

  const rawText = (response?.text || '').trim();
  if (!rawText) {
    throw new Error(`Model returned an empty response for page(s) ${pageNumbers.join(', ')}.`);
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (parseErr) {
    throw new Error(`Model returned invalid JSON for page(s) ${pageNumbers.join(', ')}: ${parseErr.message}`);
  }

  const rawTxs = Array.isArray(parsed?.transactions) ? parsed.transactions : [];
  const rawTotals = Array.isArray(parsed?.statement_totals) ? parsed.statement_totals : [];
  const rawSummaries = Array.isArray(parsed?.page_summaries) ? parsed.page_summaries : [];

  // Filter out empty stub fragments that have neither payee nor amount
  const transactions = rawTxs
    .filter((r) => r && typeof r === 'object')
    .map((r) => normalizeRow(r, pageNumbers))
    .filter((r) => r.payee !== null || r.amount !== null);

  const statement_totals = rawTotals
    .filter((t) => t && typeof t === 'object')
    .map((t) => normalizeStatementTotal(t, pageNumbers))
    .filter(Boolean);

  const page_summaries = rawSummaries
    .filter((s) => s && typeof s === 'object' && typeof s.summary === 'string' && s.summary.trim())
    .map((s) => ({
      page: pageNumbers.includes(Math.trunc(Number(s.page))) ? Math.trunc(Number(s.page)) : pageNumbers[0],
      summary: s.summary.trim(),
    }));

  return { transactions, statement_totals, page_summaries, usedModel };
}

export async function OPTIONS() {
  return new Response(null, { status: 204 });
}

export async function POST(request) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim() || 'gemini-3.5-flash-lite';

  if (!apiKey) {
    console.error('[api/documents/parse] GEMINI_API_KEY is not configured');
    return jsonResponse(
      {
        code: 'GEMINI_API_KEY_MISSING',
        detail:
          'Server-side GEMINI_API_KEY is not configured yet. Add GEMINI_API_KEY in Vercel Project Settings > Environment Variables and redeploy.',
      },
      503
    );
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return jsonResponse(
      {
        code: 'PAYLOAD_TOO_LARGE',
        detail: 'This upload batch is too large for a single request. Please retry with fewer pages per batch.',
      },
      413
    );
  }

  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  const ai = new GoogleGenAI({ apiKey });

  // =========================================================================
  // MODE 1: Multimodal JSON Page Batch ({ filename, pages: [{ page, mimeType, imageBase64, textLayer }] })
  // =========================================================================
  if (contentType.includes('application/json')) {
    let body;
    try {
      body = await request.json();
    } catch (err) {
      console.error('[api/documents/parse] Invalid JSON body:', err);
      return jsonResponse(
        {
          code: 'INVALID_JSON',
          detail: 'Could not read the uploaded page batch payload.',
        },
        400
      );
    }

    const filename = String(body?.filename || 'document.pdf').slice(0, 200);
    const rawPages = Array.isArray(body?.pages) ? body.pages : [];

    if (rawPages.length === 0) {
      return jsonResponse(
        { code: 'NO_PAGES', detail: 'No pages were included in this extraction batch.' },
        400
      );
    }
    if (rawPages.length > MAX_BATCH_PAGES) {
      return jsonResponse(
        {
          code: 'BATCH_TOO_LARGE',
          detail: `Maximum ${MAX_BATCH_PAGES} pages per batch are supported to avoid timeouts.`,
        },
        400
      );
    }

    const pages = [];
    for (let i = 0; i < rawPages.length; i++) {
      const p = rawPages[i];
      const pageNum = Math.max(1, Math.trunc(Number(p?.page) || i + 1));
      const mimeType = String(p?.mimeType || 'image/jpeg').toLowerCase();
      let imageBase64 = typeof p?.imageBase64 === 'string' ? p.imageBase64.trim() : '';
      if (imageBase64.startsWith('data:')) {
        const commaIdx = imageBase64.indexOf(',');
        if (commaIdx !== -1) imageBase64 = imageBase64.slice(commaIdx + 1);
      }
      if (!imageBase64) {
        return jsonResponse(
          { code: 'EMPTY_PAGE_IMAGE', detail: `Page ${pageNum} is missing image data.` },
          400
        );
      }
      if (!SUPPORTED_IMAGE_MIME_TYPES.has(mimeType)) {
        return jsonResponse(
          { code: 'UNSUPPORTED_IMAGE_TYPE', detail: `Unsupported image type "${mimeType}" on page ${pageNum}.` },
          400
        );
      }
      pages.push({
        page: pageNum,
        mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
        imageBase64,
        textLayer: typeof p?.textLayer === 'string' ? p.textLayer : '',
      });
    }

    try {
      const result = await runMultimodalBatch(ai, model, filename, pages);

      // Compute batch totals strictly in code (integer paise math)
      let creditPaise = 0;
      let debitPaise = 0;
      for (const tx of result.transactions) {
        if (tx.amount === null || tx.amount === undefined) continue;
        const paise = Math.round(Number(tx.amount) * 100);
        if (tx.type === 'credit') creditPaise += paise;
        else if (tx.type === 'debit') debitPaise += paise;
      }

      const totalInflow = creditPaise / 100;
      const totalOutflow = debitPaise / 100;

      return jsonResponse({
        status: 'SUCCESS',
        model: result.usedModel || model,
        filename,
        pages_processed: pages.map((p) => p.page),
        total_extracted: result.transactions.length,
        total_inflow: totalInflow,
        total_outflow: totalOutflow,
        net_impact: Math.round((creditPaise - debitPaise)) / 100,
        transactions: result.transactions,
        statement_totals: result.statement_totals,
        page_summaries: result.page_summaries,
      });
    } catch (err) {
      console.error('[api/documents/parse] Multimodal batch error:', err);
      const mapped = normalizeGeminiError(err);
      return jsonResponse({ code: mapped.code, detail: mapped.detail }, mapped.status);
    }
  }

  // =========================================================================
  // MODE 2: Direct Multipart File Upload (images or small PDFs)
  // =========================================================================
  if (contentType.includes('multipart/form-data')) {
    let formData;
    try {
      formData = await request.formData();
    } catch (err) {
      console.error('[api/documents/parse] Multipart parse error:', err);
      return jsonResponse(
        { code: 'INVALID_UPLOAD', detail: 'Unable to read uploaded file form data.' },
        400
      );
    }

    const files = formData.getAll('files').filter((f) => f && typeof f.arrayBuffer === 'function');
    const pageOffset = Math.max(1, parseInt(String(formData.get('page_offset') || '1'), 10) || 1);

    if (!files.length) {
      return jsonResponse({ code: 'NO_FILES', detail: 'No files were uploaded.' }, 400);
    }

    const allTransactions = [];
    const allStatementTotals = [];
    const allPageSummaries = [];
    const fileSummaries = [];

    for (const file of files) {
      const filename = file.name || 'document';
      const ext = filename.toLowerCase().split('.').pop();
      const bytes = new Uint8Array(await file.arrayBuffer());
      const base64Data = Buffer.from(bytes).toString('base64');

      const mimeByExt = {
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        webp: 'image/webp',
        gif: 'image/gif',
        bmp: 'image/bmp',
        tiff: 'image/tiff',
        tif: 'image/tiff',
        heic: 'image/heic',
        heif: 'image/heif',
        pdf: 'application/pdf',
      };
      const mimeType = file.type && file.type !== 'application/octet-stream' ? file.type : mimeByExt[ext];

      if (!mimeType || (!SUPPORTED_IMAGE_MIME_TYPES.has(mimeType.toLowerCase()) && mimeType !== 'application/pdf')) {
        return jsonResponse(
          {
            code: 'UNSUPPORTED_FORMAT',
            filename,
            detail: `File format ".${ext}" is not supported by the vision extractor. Upload a PDF or image (JPG, PNG, WEBP).`,
          },
          400
        );
      }

      try {
        const result = await runMultimodalBatch(ai, model, filename, [
          {
            page: pageOffset,
            mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
            imageBase64: base64Data,
            textLayer: '',
          },
        ]);

        let creditPaise = 0;
        let debitPaise = 0;
        for (const tx of result.transactions) {
          if (tx.amount === null) continue;
          const paise = Math.round(Number(tx.amount) * 100);
          if (tx.type === 'credit') creditPaise += paise;
          else if (tx.type === 'debit') debitPaise += paise;
        }

        allTransactions.push(...result.transactions);
        allStatementTotals.push(...result.statement_totals);
        allPageSummaries.push(...result.page_summaries);
        fileSummaries.push({
          filename,
          format: ext.toUpperCase(),
          file_size_kb: Math.round((bytes.byteLength / 1024) * 10) / 10,
          model,
          transactions_count: result.transactions.length,
          inflow: creditPaise / 100,
          outflow: debitPaise / 100,
        });
      } catch (err) {
        console.error('[api/documents/parse] Direct file vision error:', err);
        const mapped = normalizeGeminiError(err);
        return jsonResponse({ code: mapped.code, filename, detail: mapped.detail }, mapped.status);
      }
    }

    let totalCreditPaise = 0;
    let totalDebitPaise = 0;
    for (const tx of allTransactions) {
      if (tx.amount === null) continue;
      const paise = Math.round(Number(tx.amount) * 100);
      if (tx.type === 'credit') totalCreditPaise += paise;
      else if (tx.type === 'debit') totalDebitPaise += paise;
    }

    return jsonResponse({
      status: 'SUCCESS',
      model,
      files_processed: fileSummaries.length,
      file_summaries: fileSummaries,
      total_extracted: allTransactions.length,
      total_inflow: totalCreditPaise / 100,
      total_outflow: totalDebitPaise / 100,
      net_impact: (totalCreditPaise - totalDebitPaise) / 100,
      transactions: allTransactions,
      statement_totals: allStatementTotals,
      page_summaries: allPageSummaries,
    });
  }

  return jsonResponse(
    {
      code: 'UNSUPPORTED_CONTENT_TYPE',
      detail: 'Expected application/json page batch or multipart/form-data upload.',
    },
    415
  );
}
