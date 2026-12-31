import { GoogleGenAI } from '@google/genai';

export const maxDuration = 60;

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function buildCodeAggregates(transactions = []) {
  let debitPaise = 0;
  let creditPaise = 0;
  const byCategory = {};
  const byPayee = {};
  const byMonth = {};

  const monthNames = [
    'january', 'february', 'march', 'april', 'may', 'june',
    'july', 'august', 'september', 'october', 'november', 'december',
  ];

  for (const tx of transactions) {
    if (!tx || typeof tx !== 'object') continue;
    const amt = tx.amount !== null && tx.amount !== undefined ? Number(tx.amount) : null;
    const paise = amt !== null && Number.isFinite(amt) ? Math.round(amt * 100) : 0;
    const txType = tx.type === 'credit' || tx.type === 'income' ? 'credit' : tx.type === 'debit' || tx.type === 'expense' ? 'debit' : 'unknown';
    const page = tx.page ?? null;

    if (txType === 'credit') creditPaise += paise;
    else if (txType === 'debit') debitPaise += paise;

    const cat = tx.category || 'Uncategorized';
    if (!byCategory[cat]) byCategory[cat] = { debitPaise: 0, creditPaise: 0, count: 0, pages: new Set() };
    byCategory[cat].count += 1;
    if (txType === 'credit') byCategory[cat].creditPaise += paise;
    else if (txType === 'debit') byCategory[cat].debitPaise += paise;
    if (page !== null) byCategory[cat].pages.add(page);

    const payee = (tx.payee || tx.description || 'Unknown').trim();
    const payeeKey = payee.toLowerCase();
    if (!byPayee[payeeKey]) byPayee[payeeKey] = { payee, debitPaise: 0, creditPaise: 0, count: 0, pages: new Set() };
    byPayee[payeeKey].count += 1;
    if (txType === 'credit') byPayee[payeeKey].creditPaise += paise;
    else if (txType === 'debit') byPayee[payeeKey].debitPaise += paise;
    if (page !== null) byPayee[payeeKey].pages.add(page);

    let periodKey = 'Unknown Period';
    if (tx.date && /^\d{4}-\d{2}/.test(tx.date)) {
      periodKey = tx.date.slice(0, 7);
    } else if (tx.date_raw) {
      const lower = String(tx.date_raw).toLowerCase();
      const matched = monthNames.find((m) => lower.includes(m) || lower.includes(m.slice(0, 3)));
      if (matched) periodKey = matched[0].toUpperCase() + matched.slice(1);
    }
    if (!byMonth[periodKey]) byMonth[periodKey] = { debitPaise: 0, creditPaise: 0, count: 0, pages: new Set() };
    byMonth[periodKey].count += 1;
    if (txType === 'credit') byMonth[periodKey].creditPaise += paise;
    else if (txType === 'debit') byMonth[periodKey].debitPaise += paise;
    if (page !== null) byMonth[periodKey].pages.add(page);
  }

  const formatMap = (obj, labelKey = null) =>
    Object.entries(obj)
      .map(([k, v]) => ({
        name: labelKey ? v[labelKey] : k,
        debit: v.debitPaise / 100,
        credit: v.creditPaise / 100,
        count: v.count,
        pages: Array.from(v.pages).sort((a, b) => a - b),
      }))
      .sort((a, b) => b.debit + b.credit - (a.debit + a.credit));

  return {
    transaction_count: transactions.length,
    total_debit: debitPaise / 100,
    total_credit: creditPaise / 100,
    net_flow: (creditPaise - debitPaise) / 100,
    top_payees: formatMap(byPayee, 'payee').slice(0, 40),
    categories: formatMap(byCategory),
    periods: formatMap(byMonth),
  };
}

function extractCitedPages(text) {
  const pages = new Set();
  const regex = /\b(?:p\.|pg\.?|page)\s*(\d+)\b/gi;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const num = parseInt(match[1], 10);
    if (Number.isFinite(num) && num > 0) pages.add(num);
  }
  return Array.from(pages).sort((a, b) => a - b);
}

export async function OPTIONS() {
  return new Response(null, { status: 204 });
}

export async function POST(request) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim() || 'gemini-3.5-flash-lite';

  if (!apiKey) {
    console.error('[api/documents/ask] GEMINI_API_KEY is not configured');
    return jsonResponse(
      {
        code: 'GEMINI_API_KEY_MISSING',
        detail:
          'Server-side GEMINI_API_KEY is not configured. Add GEMINI_API_KEY in Vercel Environment Variables to ask questions about uploaded documents.',
      },
      503
    );
  }

  let body;
  try {
    body = await request.json();
  } catch (err) {
    console.error('[api/documents/ask] Invalid JSON body:', err);
    return jsonResponse({ code: 'INVALID_JSON', detail: 'Invalid question payload.' }, 400);
  }

  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  if (!question) {
    return jsonResponse({ code: 'EMPTY_QUESTION', detail: 'Please enter a question about the document.' }, 400);
  }

  const filename = String(body?.filename || 'Uploaded Document').slice(0, 200);
  const transactions = Array.isArray(body?.transactions) ? body.transactions : [];
  const statementTotals = Array.isArray(body?.statement_totals) ? body.statement_totals : [];
  const pageSummaries = Array.isArray(body?.page_summaries) ? body.page_summaries : [];
  const periodChecks = Array.isArray(body?.period_checks) ? body.period_checks : [];
  const skippedPages = Array.isArray(body?.skipped_pages) ? body.skipped_pages : [];
  const history = Array.isArray(body?.history) ? body.history.slice(-6) : [];

  const aggregates = buildCodeAggregates(transactions);

  // Compact row listing with exact page numbers for granular lookups
  const compactRows = transactions.slice(0, 600).map((t) => ({
    p: t.page ?? null,
    d: t.date || t.date_raw || null,
    payee: t.payee || t.description || null,
    amt: t.amount ?? null,
    type: t.type || null,
    cat: t.category || null,
    flag: t.needs_review ? (t.review_reasons || []).join('; ') : undefined,
  }));

  const contextBlock = JSON.stringify(
    {
      filename,
      code_calculated_aggregates: aggregates,
      statement_printed_totals: statementTotals,
      period_reconciliation: periodChecks,
      skipped_pages: skippedPages,
      page_summaries: pageSummaries,
      transactions: compactRows,
    },
    null,
    0
  );

  const systemInstruction =
    'You are FinAgent\'s Document Q&A assistant. Answer the user\'s question strictly from the provided document context.\n' +
    'STRICT RULES:\n' +
    '1. ALWAYS cite exact page numbers in parentheses, e.g., (p. 3) or (p. 13, p. 53), for every transaction, total, or fact you mention.\n' +
    '2. NEVER calculate sums by hand when `code_calculated_aggregates` or `period_reconciliation` already provides the exact code-calculated total; use those exact numbers.\n' +
    '3. Format currency in ₹ with Indian commas (e.g., ₹3,000 or ₹10,613.05).\n' +
    '4. Never invent missing years, transactions, or numbers. If dates have no year or pages were skipped, state that clearly.\n' +
    '5. Keep answers concise, clear, and well-structured with bullet points when listing items.';

  const conversationContents = [];
  for (const turn of history) {
    if (!turn || !turn.content) continue;
    conversationContents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(turn.content).slice(0, 1500) }],
    });
  }
  conversationContents.push({
    role: 'user',
    parts: [
      {
        text: `DOCUMENT CONTEXT (JSON):\n${contextBlock}\n\nUSER QUESTION:\n${question}`,
      },
    ],
  });

  try {
    const ai = new GoogleGenAI({ apiKey });
    const candidates = Array.from(
      new Set([model, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest', 'gemini-3-flash-preview'])
    );
    let response = null;
    let usedModel = model;
    let lastErr = null;

    for (let i = 0; i < candidates.length; i++) {
      try {
        response = await ai.models.generateContent({
          model: candidates[i],
          contents: conversationContents,
          config: {
            systemInstruction,
            temperature: 0.2,
          },
        });
        usedModel = candidates[i];
        break;
      } catch (err) {
        lastErr = err;
        const lower = String(err?.message || err || '').toLowerCase();
        const retryable =
          lower.includes('503') ||
          lower.includes('unavailable') ||
          lower.includes('high demand') ||
          lower.includes('429') ||
          lower.includes('resource_exhausted') ||
          lower.includes('not found');
        if (!retryable || i === candidates.length - 1) throw err;
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    }

    if (!response) throw lastErr || new Error('AI Q&A temporarily unavailable');

    const answer = (response?.text || '').trim();
    if (!answer) {
      return jsonResponse(
        { code: 'EMPTY_ANSWER', detail: 'The AI returned an empty answer. Please try rephrasing your question.' },
        502
      );
    }

    return jsonResponse({
      status: 'SUCCESS',
      answer,
      citations: extractCitedPages(answer),
      model: usedModel,
    });
  } catch (err) {
    console.error('[api/documents/ask] Gemini Q&A error:', err);
    const lower = String(err?.message || '').toLowerCase();
    const isBusy = lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand') || lower.includes('429');
    return jsonResponse(
      {
        code: isBusy ? 'GEMINI_OVERLOADED' : 'DOCUMENT_QA_ERROR',
        detail: isBusy
          ? 'The AI service is temporarily experiencing high demand. Please try asking again in a few seconds.'
          : 'Unable to answer that question right now. Please try again.',
      },
      isBusy ? 503 : 502
    );
  }
}
