import { GoogleGenAI, Type } from '@google/genai';
import { PDFDocument } from 'pdf-lib';

export const config = {
  api: {
    bodyParser: false,
  },
  maxDuration: 60,
};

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

const INLINE_PDF_MAX_BYTES = 15 * 1024 * 1024;
const BALANCE_TOLERANCE = 0.02;

function buildResponseSchema() {
  return {
    type: Type.OBJECT,
    properties: {
      transactions: {
        type: Type.ARRAY,
        description: 'All transaction rows extracted in reading order from every page in the PDF.',
        items: {
          type: Type.OBJECT,
          properties: {
            date: {
              type: Type.STRING,
              nullable: true,
              description: 'Transaction date in YYYY-MM-DD format, or null if unreadable.',
            },
            description: {
              type: Type.STRING,
              nullable: true,
              description: 'Full merchant/narration text, or null if unreadable.',
            },
            amount: {
              type: Type.NUMBER,
              nullable: true,
              description: 'Positive numeric transaction amount, or null if unreadable.',
            },
            type: {
              type: Type.STRING,
              enum: ['credit', 'debit'],
              nullable: true,
              description: "'credit' for deposits/inflows/refunds, 'debit' for withdrawals/payments/fees, or null if unreadable.",
            },
            balance: {
              type: Type.NUMBER,
              nullable: true,
              description: 'Running account balance printed on this row, or null if absent or unreadable.',
            },
            category: {
              type: Type.STRING,
              enum: ALLOWED_CATEGORIES,
              nullable: true,
              description: 'Best matching category, or null if unreadable.',
            },
            page: {
              type: Type.INTEGER,
              description: '1-based page number where this row appears.',
            },
          },
          required: ['date', 'description', 'amount', 'type', 'balance', 'category', 'page'],
        },
      },
    },
    required: ['transactions'],
  };
}

function buildExtractionPrompt(absStartPage, absEndPage) {
  const pageCount = absEndPage - absStartPage + 1;
  return (
    `You are a precision financial statement extractor. This PDF contains ${pageCount} page(s), ` +
    `corresponding to original statement page(s) ${absStartPage} through ${absEndPage}.\n\n` +
    'STRICT RULES:\n' +
    '1. Extract EVERY single transaction row from EVERY page, including scanned or image-based pages.\n' +
    '2. Preserve exact reading order as printed in the statement.\n' +
    "3. EXCLUDE non-transaction lines: page headers/footers, column headings, 'Opening Balance', " +
    "'Closing Balance', 'Brought Forward', 'Carried Forward', 'Page Total', and summary blocks.\n" +
    '4. NEVER guess, infer, or fabricate any missing or illegible value. If a field cannot be read with certainty, return JSON null.\n' +
    '5. Normalize readable dates to YYYY-MM-DD. If unreadable or missing, return null.\n' +
    "6. Set 'amount' to a positive number (no currency symbols or commas). If unreadable, return null.\n" +
    "7. Set 'type' to 'credit' (deposits, salary, refunds, CR) or 'debit' (withdrawals, payments, fees, DR). If unclear, return null.\n" +
    "8. Set 'balance' to the numeric running balance printed on that row (keep negative sign if overdrawn), or null if absent/unreadable.\n" +
    `9. Set 'category' to one of: ${ALLOWED_CATEGORIES.join(', ')}, or null if description is unreadable.\n` +
    `10. Set 'page' to the exact original 1-based page number between ${absStartPage} and ${absEndPage} (chunk page 1 = page ${absStartPage}).\n` +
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

function normalizeRow(raw, absStartPage, absEndPage) {
  const cleanDate =
    typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date.trim())
      ? raw.date.trim()
      : null;

  const cleanDesc =
    typeof raw.description === 'string' && raw.description.trim()
      ? raw.description.replace(/\s+/g, ' ').trim()
      : null;

  let amt = safeFloat(raw.amount);
  if (amt !== null) {
    amt = amt === 0 ? null : Math.abs(amt);
  }

  let cleanType = null;
  if (typeof raw.type === 'string') {
    const tl = raw.type.trim().toLowerCase();
    if (['credit', 'cr', 'income', 'deposit'].includes(tl)) cleanType = 'credit';
    else if (['debit', 'dr', 'expense', 'withdrawal'].includes(tl)) cleanType = 'debit';
  }

  const bal = safeFloat(raw.balance);
  const cleanCat =
    typeof raw.category === 'string' && ALLOWED_CATEGORIES.includes(raw.category.trim())
      ? raw.category.trim()
      : null;

  const chunkLen = absEndPage - absStartPage + 1;
  let pageNum = absStartPage;
  if (typeof raw.page === 'number' && Number.isFinite(raw.page)) {
    const p = Math.trunc(raw.page);
    if (p >= absStartPage && p <= absEndPage) pageNum = p;
    else if (p >= 1 && p <= chunkLen) pageNum = absStartPage + (p - 1);
    else pageNum = Math.max(absStartPage, Math.min(absEndPage, p));
  }

  return {
    date: cleanDate,
    description: cleanDesc,
    amount: amt,
    type: cleanType,
    balance: bal,
    category: cleanCat,
    page: pageNum,
  };
}

function dedupeChunkBoundary(accumulated, chunkRows, boundaryPage) {
  if (!accumulated.length || !chunkRows.length) return chunkRows;
  const sig = (r) =>
    JSON.stringify([
      r.date,
      (r.description || '').toLowerCase().replace(/[^a-z0-9]/g, ''),
      r.amount,
      r.type,
      r.balance,
    ]);
  const tailSigs = new Set(
    accumulated
      .slice(-3)
      .filter((r) => r.page === boundaryPage)
      .map(sig)
  );
  if (!tailSigs.size) return chunkRows;

  const out = [...chunkRows];
  while (out.length && out[0].page === boundaryPage + 1 && tailSigs.has(sig(out[0]))) {
    out.shift();
  }
  return out;
}

function verifyRunningBalances(rows) {
  for (const r of rows) {
    r.balance_mismatch = false;
    r.balance_expected = null;
    r.balance_diff = null;
    r.balance_note = null;
  }

  if (rows.length < 2) {
    return { rows, audit: { checked_rows: 0, mismatch_count: 0, order: 'ascending' } };
  }

  const signedDelta = (r) => {
    if (r.amount === null || r.amount === undefined) return null;
    if (r.type === 'credit') return Number(r.amount);
    if (r.type === 'debit') return -Number(r.amount);
    return null;
  };

  let ascMatches = 0;
  let descMatches = 0;
  let descChecked = 0;

  for (let i = 1; i < rows.length; i++) {
    const prevBal = rows[i - 1].balance;
    const currBal = rows[i].balance;
    if (prevBal === null || currBal === null) continue;

    const dCurr = signedDelta(rows[i]);
    if (dCurr !== null && Math.abs(prevBal + dCurr - currBal) <= BALANCE_TOLERANCE) {
      ascMatches++;
    }
    const dPrev = signedDelta(rows[i - 1]);
    if (dPrev !== null) {
      descChecked++;
      if (Math.abs(currBal + dPrev - prevBal) <= BALANCE_TOLERANCE) {
        descMatches++;
      }
    }
  }

  const order = descChecked > 0 && descMatches > ascMatches ? 'descending' : 'ascending';
  let checkedRows = 0;
  let mismatchCount = 0;

  const checkPair = (prevBal, currRow) => {
    const currBal = currRow.balance;
    const delta = signedDelta(currRow);
    if (prevBal === null || currBal === null || delta === null) return;
    checkedRows++;
    const expected = Math.round((prevBal + delta) * 100) / 100;
    const diff = Math.round((currBal - expected) * 100) / 100;
    currRow.balance_expected = expected;
    currRow.balance_diff = diff;
    if (Math.abs(diff) > BALANCE_TOLERANCE) {
      mismatchCount++;
      currRow.balance_mismatch = true;
      const sign = delta >= 0 ? '+' : '-';
      const diffStr = diff >= 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2);
      currRow.balance_note = `Balance mismatch: expected ${expected.toFixed(2)} (prev ${prevBal.toFixed(2)} ${sign} ${Math.abs(delta).toFixed(2)}), found ${currBal.toFixed(2)} (diff ${diffStr})`;
    }
  };

  if (order === 'ascending') {
    for (let i = 1; i < rows.length; i++) {
      checkPair(rows[i - 1].balance, rows[i]);
    }
  } else {
    for (let i = rows.length - 2; i >= 0; i--) {
      checkPair(rows[i + 1].balance, rows[i]);
    }
  }

  return { rows, audit: { checked_rows: checkedRows, mismatch_count: mismatchCount, order } };
}

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

async function slicePdfPages(srcDoc, startIdx, endIdx) {
  const chunkDoc = await PDFDocument.create();
  const indices = [];
  for (let i = startIdx; i <= endIdx; i++) indices.push(i);
  const copied = await chunkDoc.copyPages(srcDoc, indices);
  for (const p of copied) chunkDoc.addPage(p);
  return await chunkDoc.save();
}

async function extractChunkWithGemini(ai, model, chunkUint8, absStartPage, absEndPage) {
  const prompt = buildExtractionPrompt(absStartPage, absEndPage);
  const base64Pdf = Buffer.from(chunkUint8).toString('base64');

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        inlineData: {
          mimeType: 'application/pdf',
          data: base64Pdf,
        },
      },
      prompt,
    ],
    config: {
      temperature: 0,
      responseMimeType: 'application/json',
      responseSchema: buildResponseSchema(),
    },
  });

  const rawText = (response?.text || '').trim();
  if (!rawText) {
    throw new Error(`Gemini returned an empty response for pages ${absStartPage}-${absEndPage}.`);
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (e) {
    throw new Error(`Gemini returned invalid JSON for pages ${absStartPage}-${absEndPage}: ${e.message}`);
  }

  if (!parsed || !Array.isArray(parsed.transactions)) {
    throw new Error(`Gemini response for pages ${absStartPage}-${absEndPage} did not include a 'transactions' array.`);
  }

  return parsed.transactions
    .filter((r) => r && typeof r === 'object')
    .map((r) => normalizeRow(r, absStartPage, absEndPage));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ code: 'METHOD_NOT_ALLOWED', detail: 'Only POST is allowed.' });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || 'gemini-helium').trim() || 'gemini-helium';
  const chunkPages = Math.max(1, parseInt(process.env.PDF_CHUNK_PAGES || '5', 10) || 5);

  if (!apiKey) {
    return res.status(503).json({
      code: 'GEMINI_API_KEY_MISSING',
      detail: 'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Vercel Project Settings > Environment Variables.',
    });
  }

  let formData;
  try {
    const rawBody = await readRawBody(req);
    const webReq = new Request('http://localhost/api/documents/parse', {
      method: 'POST',
      headers: req.headers,
      body: rawBody,
    });
    formData = await webReq.formData();
  } catch (err) {
    return res.status(400).json({
      code: 'INVALID_UPLOAD',
      detail: `Unable to parse uploaded file payload: ${err.message}`,
    });
  }

  const files = formData.getAll('files').filter((f) => f && typeof f.arrayBuffer === 'function');
  const password = formData.get('password') ? String(formData.get('password')) : null;
  const pageOffset = Math.max(1, parseInt(String(formData.get('page_offset') || '1'), 10) || 1);
  const skipBalanceCheck = String(formData.get('skip_balance_check') || 'false').toLowerCase() === 'true';

  if (!files.length) {
    return res.status(400).json({ code: 'NO_FILES', detail: 'No documents were uploaded.' });
  }

  const ai = new GoogleGenAI({ apiKey });
  const allRows = [];
  const fileSummaries = [];
  let totalCheckedBalances = 0;
  let totalBalanceMismatches = 0;

  for (const file of files) {
    const filename = file.name || 'statement.pdf';
    const ext = filename.toLowerCase().split('.').pop();
    const bytes = new Uint8Array(await file.arrayBuffer());

    if (ext !== 'pdf') {
      return res.status(400).json({
        code: 'UNSUPPORTED_IN_SERVERLESS',
        filename,
        detail: `Serverless extraction currently handles PDF statements. Connect the FastAPI backend for .${ext} files, or export as PDF.`,
      });
    }

    let pdfDoc;
    try {
      pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    } catch (loadErr) {
      const msg = String(loadErr?.message || '');
      if (msg.toLowerCase().includes('encrypt')) {
        if (!password) {
          return res.status(423).json({
            code: 'PDF_PASSWORD_REQUIRED',
            filename,
            detail: `'${filename}' is password-protected. Please enter the PDF password to unlock it.`,
          });
        }
        return res.status(423).json({
          code: 'PDF_DECRYPT_BACKEND_REQUIRED',
          filename,
          detail: `'${filename}' is encrypted. Password decryption requires the Python backend (PyMuPDF) or an unlocked PDF copy; your password was not stored.`,
        });
      }
      return res.status(400).json({
        code: 'INVALID_PDF',
        filename,
        detail: `Unable to open PDF '${filename}'. The file may be corrupted or not a valid PDF.`,
      });
    }

    const totalPages = pdfDoc.getPageCount();
    if (totalPages === 0) {
      return res.status(400).json({
        code: 'EMPTY_PDF',
        filename,
        detail: `'${filename}' contains 0 pages.`,
      });
    }

    const queue = [];
    for (let s = 0; s < totalPages; s += chunkPages) {
      queue.push([s, Math.min(totalPages - 1, s + chunkPages - 1)]);
    }

    const chunks = [];
    while (queue.length) {
      const [s, e] = queue.shift();
      const chunkBytes = await slicePdfPages(pdfDoc, s, e);
      if (chunkBytes.byteLength > INLINE_PDF_MAX_BYTES && s < e) {
        const mid = Math.floor((s + e) / 2);
        queue.unshift([mid + 1, e]);
        queue.unshift([s, mid]);
      } else {
        chunks.push([s, e, chunkBytes]);
      }
    }

    const fileRows = [];
    try {
      for (const [s, e, chunkBytes] of chunks) {
        const absStart = pageOffset + s;
        const absEnd = pageOffset + e;
        let chunkRows = await extractChunkWithGemini(ai, model, chunkBytes, absStart, absEnd);
        if (fileRows.length) {
          chunkRows = dedupeChunkBoundary(fileRows, chunkRows, absStart - 1);
        }
        fileRows.push(...chunkRows);
      }
    } catch (geminiErr) {
      return res.status(502).json({
        code: 'GEMINI_API_ERROR',
        filename,
        detail: geminiErr.message || 'Gemini PDF extraction failed.',
      });
    }

    let audit = { checked_rows: 0, mismatch_count: 0, order: 'deferred' };
    if (!skipBalanceCheck) {
      const verified = verifyRunningBalances(fileRows);
      audit = verified.audit;
      totalCheckedBalances += audit.checked_rows;
      totalBalanceMismatches += audit.mismatch_count;
    }

    const inflow = fileRows
      .filter((t) => t.type === 'credit' && t.amount !== null)
      .reduce((acc, t) => acc + Number(t.amount), 0);
    const outflow = fileRows
      .filter((t) => t.type === 'debit' && t.amount !== null)
      .reduce((acc, t) => acc + Number(t.amount), 0);

    fileSummaries.push({
      filename,
      format: 'PDF',
      file_size_kb: Math.round((bytes.byteLength / 1024) * 10) / 10,
      total_pages: totalPages,
      chunks_processed: chunks.length,
      model,
      balance_audit: audit,
      transactions_count: fileRows.length,
      inflow: Math.round(inflow * 100) / 100,
      outflow: Math.round(outflow * 100) / 100,
    });
    allRows.push(...fileRows);
  }

  const totalInflow = Math.round(
    allRows
      .filter((t) => t.type === 'credit' && t.amount !== null)
      .reduce((acc, t) => acc + Number(t.amount), 0) * 100
  ) / 100;
  const totalOutflow = Math.round(
    allRows
      .filter((t) => t.type === 'debit' && t.amount !== null)
      .reduce((acc, t) => acc + Number(t.amount), 0) * 100
  ) / 100;

  return res.status(200).json({
    status: 'SUCCESS',
    files_processed: fileSummaries.length,
    file_summaries: fileSummaries,
    total_extracted: allRows.length,
    total_inflow: totalInflow,
    total_outflow: totalOutflow,
    net_impact: Math.round((totalInflow - totalOutflow) * 100) / 100,
    balance_audit: {
      checked_rows: totalCheckedBalances,
      mismatch_count: totalBalanceMismatches,
    },
    transactions: allRows,
  });
}
