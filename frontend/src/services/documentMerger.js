/**
 * FinAgent Deterministic Document Post-Processing Engine
 * Pure JavaScript (no DOM dependencies) — handles:
 *  1. Stitching rows split across page boundaries
 *  2. Removing exact consecutive-page overlapping screenshot duplicates
 *  3. Flagging doubtful duplicates (without deleting them)
 *  4. Recomputing all totals strictly in code (integer paise math)
 *  5. Reconciling code totals against printed statement totals & running balances
 */

const BALANCE_TOLERANCE = 0.02;
const TOTAL_MATCH_TOLERANCE = 0.05;
const MAX_OVERLAP_WINDOW = 6;

const MONTH_NAMES = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];

const MONTH_ABBR_MAP = {
  jan: 'January', january: 'January',
  feb: 'February', february: 'February',
  mar: 'March', march: 'March',
  apr: 'April', april: 'April',
  may: 'May',
  jun: 'June', june: 'June',
  jul: 'July', july: 'July',
  aug: 'August', august: 'August',
  sep: 'September', sept: 'September', september: 'September',
  oct: 'October', october: 'October',
  nov: 'November', november: 'November',
  dec: 'December', december: 'December',
};

export function normalizePayeeForMatch(val) {
  if (!val || typeof val !== 'string') return '';
  return val
    .toLowerCase()
    .replace(/^(?:paid to|payment to|received from|requested by)\s*[:\-]?\s*/i, '')
    .replace(/\.{2,}\s*$/, '')
    .replace(/[^a-z0-9]/g, '');
}

export function isTruncatedPayee(val) {
  return typeof val === 'string' && /\.{2,}\s*$/.test(val.trim());
}

export function payeesMatch(a, b) {
  const na = normalizePayeeForMatch(a);
  const nb = normalizePayeeForMatch(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  // Allow truncated UI names ("M S SRI SAMPATH VINAYA..." vs "M S SRI SAMPATH VINAYAK")
  const shorter = na.length <= nb.length ? na : nb;
  const longer = na.length <= nb.length ? nb : na;
  if (shorter.length >= 6 && longer.startsWith(shorter) && (isTruncatedPayee(a) || isTruncatedPayee(b))) {
    return true;
  }
  return false;
}

export function normalizeDateKey(row) {
  if (!row) return '';
  if (row.date && /^\d{4}-\d{2}-\d{2}$/.test(String(row.date).trim())) {
    return String(row.date).trim();
  }
  if (row.date_raw && typeof row.date_raw === 'string') {
    let s = row.date_raw.trim().toLowerCase().replace(/\s+/g, ' ');
    // Normalize "07 november" -> "7 november", "7 nov" -> "7 november"
    const m = s.match(/^0?(\d{1,2})\s+([a-z]+)(?:\s+(\d{4}))?$/);
    if (m) {
      const day = Number(m[1]);
      const mon = MONTH_ABBR_MAP[m[2]] || m[2];
      return m[3] ? `${day} ${mon.toLowerCase()} ${m[3]}` : `${day} ${mon.toLowerCase()}`;
    }
    return s;
  }
  return '';
}

export function isRelativeDateRaw(dateRaw) {
  if (!dateRaw || typeof dateRaw !== 'string') return false;
  const s = dateRaw.trim().toLowerCase();
  return (
    s.includes('yesterday') ||
    s.includes('today') ||
    s.includes('ago') ||
    s.includes('just now')
  );
}

export function amountsMatch(a, b) {
  if (a === null || a === undefined || b === null || b === undefined) return false;
  return Math.abs(Math.round(Number(a) * 100) - Math.round(Number(b) * 100)) === 0;
}

function rowCompletenessScore(r) {
  let score = 0;
  if (r.date) score += 4;
  else if (r.date_raw) score += 2;
  if (r.payee) score += 2 + Math.min(2, r.payee.length / 20);
  if (r.payee && !isTruncatedPayee(r.payee)) score += 1;
  if (r.amount !== null && r.amount !== undefined) score += 3;
  if (r.type) score += 1;
  if (r.category) score += 1;
  if (r.balance !== null && r.balance !== undefined) score += 1;
  if (!r.is_partial_top && !r.is_partial_bottom) score += 2;
  score += Number(r.confidence || 0);
  return score;
}

function recomputeReviewFlags(row) {
  const reasons = [];
  const yearMissing = !row.date && Boolean(row.date_raw);
  row.year_missing = yearMissing;

  if (yearMissing) {
    reasons.push(
      isRelativeDateRaw(row.date_raw)
        ? `Relative date "${row.date_raw}" — confirm exact date`
        : `Date missing year (${row.date_raw})`
    );
  } else if (!row.date) {
    reasons.push('Date unreadable (null)');
  }
  if (!row.payee) reasons.push('Payee unreadable (null)');
  if (row.amount === null || row.amount === undefined) reasons.push('Amount unreadable (null)');
  if (!row.type) reasons.push('Debit/credit unclear');
  if (typeof row.confidence === 'number' && row.confidence < 0.75) {
    reasons.push(`Low confidence (${Math.round(row.confidence * 100)}%)`);
  }
  if (row.doubtful_duplicate) {
    reasons.push(row.duplicate_reason || 'Possible duplicate — please verify');
  }
  if (row.balance_mismatch) {
    reasons.push(row.balance_note || 'Running balance mismatch');
  }

  row.description = row.payee;
  row.review_reasons = reasons;
  row.needs_review = reasons.length > 0;
  return row;
}

function mergeTwoRows(primary, secondary) {
  const pickBestPayee = () => {
    if (!primary.payee) return secondary.payee;
    if (!secondary.payee) return primary.payee;
    if (isTruncatedPayee(primary.payee) && !isTruncatedPayee(secondary.payee)) return secondary.payee;
    if (!isTruncatedPayee(primary.payee) && isTruncatedPayee(secondary.payee)) return primary.payee;
    return primary.payee.length >= secondary.payee.length ? primary.payee : secondary.payee;
  };

  const merged = {
    ...primary,
    date: primary.date || secondary.date || null,
    date_raw: primary.date_raw || secondary.date_raw || null,
    payee: pickBestPayee(),
    amount: primary.amount ?? secondary.amount ?? null,
    type: primary.type || secondary.type || null,
    category: primary.category || secondary.category || null,
    balance: primary.balance ?? secondary.balance ?? null,
    page: Math.min(primary.page ?? 999999, secondary.page ?? 999999),
    confidence: Math.max(Number(primary.confidence || 0), Number(secondary.confidence || 0)),
    is_partial_top: false,
    is_partial_bottom: false,
    merged_from_pages: Array.from(
      new Set([...(primary.merged_from_pages || [primary.page]), ...(secondary.merged_from_pages || [secondary.page])])
    ).filter((p) => p !== null && p !== undefined),
    notes: primary.notes || secondary.notes || null,
  };

  return recomputeReviewFlags(merged);
}

/**
 * 1. Stitch rows split across consecutive page edges (e.g. partial row at bottom of page N
 *    continued at top of page N+1, or cut-off bottom row without date/amount completed on page N+1).
 */
export function stitchSplitRows(rawRows) {
  if (!Array.isArray(rawRows) || rawRows.length < 2) {
    return { rows: (rawRows || []).map((r) => recomputeReviewFlags({ ...r })), stitchedCount: 0 };
  }

  const rows = rawRows.map((r) => ({ ...r }));
  const result = [];
  let stitchedCount = 0;

  let i = 0;
  while (i < rows.length) {
    const curr = rows[i];
    const next = rows[i + 1];

    if (next && curr.page != null && next.page === curr.page + 1) {
      const currIncomplete =
        curr.is_partial_bottom ||
        curr.amount === null ||
        curr.amount === undefined ||
        (!curr.date && !curr.date_raw) ||
        !curr.payee;

      const nextLooksContinuation =
        next.is_partial_top ||
        (currIncomplete &&
          ((payeesMatch(curr.payee, next.payee) && (curr.amount == null || next.amount == null || amountsMatch(curr.amount, next.amount))) ||
            (curr.payee && !curr.amount && !next.payee && next.amount != null)));

      // Check whether curr is the last row on curr.page and next is the first row on next.page
      if (currIncomplete && nextLooksContinuation) {
        const better = rowCompletenessScore(next) >= rowCompletenessScore(curr)
          ? mergeTwoRows(next, curr)
          : mergeTwoRows(curr, next);
        result.push(better);
        stitchedCount += 1;
        i += 2;
        continue;
      }
    }

    result.push(recomputeReviewFlags(curr));
    i += 1;
  }

  return { rows: result, stitchedCount };
}

/**
 * 2. Remove ONLY proven overlapping screenshot duplicates across consecutive pages (page N -> page N+1).
 *    Finds the longest suffix of page N matching the prefix of page N+1 (up to 6 rows).
 *    Never deletes genuine repeat payments within a page or across non-adjacent pages.
 */
export function removeOverlappingScreenshotDuplicates(rows) {
  if (!Array.isArray(rows) || rows.length < 2) {
    return { rows: rows || [], removedOverlaps: [] };
  }

  // Group into ordered runs by page
  const pageGroups = [];
  for (const row of rows) {
    const p = row.page ?? 0;
    const lastGroup = pageGroups[pageGroups.length - 1];
    if (lastGroup && lastGroup.page === p) {
      lastGroup.rows.push(row);
    } else {
      pageGroups.push({ page: p, rows: [row] });
    }
  }

  const rowsMatchForOverlap = (prevRow, nextRow, isLastRowOfPrevPage) => {
    if (!payeesMatch(prevRow.payee, nextRow.payee)) return false;
    if (!amountsMatch(prevRow.amount, nextRow.amount)) return false;
    if (prevRow.type && nextRow.type && prevRow.type !== nextRow.type) return false;

    const d1 = normalizeDateKey(prevRow);
    const d2 = normalizeDateKey(nextRow);
    if (d1 && d2) return d1 === d2;
    // Bottom-clipped screenshot row often lacks the date line while top of next page has it
    if (isLastRowOfPrevPage && (!d1 || prevRow.is_partial_bottom)) return true;
    return !d1 && !d2;
  };

  const removedOverlaps = [];

  for (let g = 1; g < pageGroups.length; g++) {
    const prevGroup = pageGroups[g - 1];
    const currGroup = pageGroups[g];

    // Only deduplicate scroll overlaps between strictly consecutive pages
    if (currGroup.page !== prevGroup.page + 1) continue;
    if (prevGroup.rows.length === 0 || currGroup.rows.length === 0) continue;

    const maxK = Math.min(MAX_OVERLAP_WINDOW, prevGroup.rows.length, currGroup.rows.length);
    let bestK = 0;

    for (let k = maxK; k >= 1; k--) {
      let allMatch = true;
      for (let offset = 0; offset < k; offset++) {
        const prevIdx = prevGroup.rows.length - k + offset;
        const isLastPrev = prevIdx === prevGroup.rows.length - 1;
        if (!rowsMatchForOverlap(prevGroup.rows[prevIdx], currGroup.rows[offset], isLastPrev)) {
          allMatch = false;
          break;
        }
      }
      if (allMatch) {
        bestK = k;
        break;
      }
    }

    if (bestK > 0) {
      // Upgrade any clipped/less-complete row in prevGroup using the fuller version from currGroup
      for (let offset = 0; offset < bestK; offset++) {
        const prevIdx = prevGroup.rows.length - bestK + offset;
        const prevRow = prevGroup.rows[prevIdx];
        const currRow = currGroup.rows[offset];
        if (rowCompletenessScore(currRow) > rowCompletenessScore(prevRow)) {
          prevGroup.rows[prevIdx] = mergeTwoRows(currRow, prevRow);
        }
        removedOverlaps.push({
          payee: currRow.payee,
          amount: currRow.amount,
          date: currRow.date || currRow.date_raw || null,
          removed_from_page: currGroup.page,
          kept_on_page: prevGroup.page,
        });
      }
      currGroup.rows = currGroup.rows.slice(bestK);
    }
  }

  const merged = [];
  for (const g of pageGroups) {
    merged.push(...g.rows);
  }
  return { rows: merged, removedOverlaps };
}

/**
 * 3. Flag doubtful duplicates WITHOUT deleting them so the user can review.
 *    Genuine repeat payments on different dates are NOT flagged.
 */
export function flagDoubtfulDuplicates(rows, existingLedger = []) {
  const seenInDoc = [];
  let doubtfulCount = 0;

  const existingKeys = new Set(
    (existingLedger || []).map((tx) => {
      const p = normalizePayeeForMatch(tx.description || tx.payee || '');
      const amt = tx.amount != null ? Math.round(Number(tx.amount) * 100) : '';
      const d = tx.date ? String(tx.date).trim() : '';
      return `${d}|${p}|${amt}`;
    })
  );

  for (const row of rows) {
    row.doubtful_duplicate = false;
    row.is_duplicate = false;
    row.duplicate_reason = null;

    const dKey = normalizeDateKey(row);
    const pKey = normalizePayeeForMatch(row.payee);
    const amtPaise = row.amount != null ? Math.round(Number(row.amount) * 100) : null;

    // Check against existing saved ledger (when ISO date is present)
    if (row.date && pKey && amtPaise !== null && existingKeys.has(`${row.date}|${pKey}|${amtPaise}`)) {
      row.doubtful_duplicate = true;
      row.is_duplicate = true;
      row.duplicate_reason = 'Matches an existing transaction already in your FinAgent ledger';
      doubtfulCount += 1;
      recomputeReviewFlags(row);
      seenInDoc.push(row);
      continue;
    }

    // Check against earlier rows in the same document
    if (pKey && amtPaise !== null) {
      const match = seenInDoc.find((prev) => {
        if (!payeesMatch(prev.payee, row.payee)) return false;
        if (!amountsMatch(prev.amount, row.amount)) return false;
        if (prev.type && row.type && prev.type !== row.type) return false;

        const prevDate = normalizeDateKey(prev);
        // Same explicit date or same raw date (e.g. two identical payments on "12 October")
        if (prevDate && dKey && prevDate === dKey) return true;
        // Both missing dates -> ambiguous, flag for review
        if (!prevDate && !dKey) return true;
        // One has relative date ("Yesterday", "5 hours ago") within 2 pages
        if ((isRelativeDateRaw(prev.date_raw) || isRelativeDateRaw(row.date_raw)) && Math.abs((row.page || 0) - (prev.page || 0)) <= 2) {
          return true;
        }
        return false;
      });

      if (match) {
        row.doubtful_duplicate = true;
        row.is_duplicate = true;
        row.duplicate_reason =
          match.page === row.page
            ? `Same payee, amount & date appears earlier on p. ${match.page} — kept for review`
            : `Possible duplicate of row on p. ${match.page} (same payee, amount & date) — kept for review`;
        doubtfulCount += 1;
      }
    }

    recomputeReviewFlags(row);
    seenInDoc.push(row);
  }

  return { rows, doubtfulCount };
}

/**
 * 4. Running balance verification (previous_balance + credit - debit == current_balance).
 */
export function verifyMergedRunningBalances(rows) {
  for (const r of rows) {
    r.balance_mismatch = false;
    r.balance_expected = null;
    r.balance_diff = null;
    r.balance_note = null;
  }

  if (rows.length < 2) {
    return { checked_rows: 0, mismatch_count: 0, order: 'ascending' };
  }

  const signedDelta = (r) => {
    if (r.amount === null || r.amount === undefined) return null;
    if (r.type === 'credit' || r.type === 'income') return Number(r.amount);
    if (r.type === 'debit' || r.type === 'expense') return -Number(r.amount);
    return null;
  };

  let ascMatches = 0;
  let descMatches = 0;
  let descChecked = 0;

  for (let i = 1; i < rows.length; i++) {
    const prevBal = rows[i - 1].balance;
    const currBal = rows[i].balance;
    if (prevBal === null || prevBal === undefined || currBal === null || currBal === undefined) continue;

    const dCurr = signedDelta(rows[i]);
    if (dCurr !== null && Math.abs(prevBal + dCurr - currBal) <= BALANCE_TOLERANCE) ascMatches++;

    const dPrev = signedDelta(rows[i - 1]);
    if (dPrev !== null) {
      descChecked++;
      if (Math.abs(currBal + dPrev - prevBal) <= BALANCE_TOLERANCE) descMatches++;
    }
  }

  const order = descChecked > 0 && descMatches > ascMatches ? 'descending' : 'ascending';
  let checkedRows = 0;
  let mismatchCount = 0;

  const checkPair = (prevBal, currRow) => {
    const currBal = currRow.balance;
    const delta = signedDelta(currRow);
    if (prevBal === null || prevBal === undefined || currBal === null || currBal === undefined || delta === null) return;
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
      currRow.balance_note = `Balance mismatch: expected ₹${expected.toFixed(2)} (prev ₹${prevBal.toFixed(2)} ${sign} ₹${Math.abs(delta).toFixed(2)}), found ₹${currBal.toFixed(2)} (diff ${diffStr})`;
      recomputeReviewFlags(currRow);
    }
  };

  if (order === 'ascending') {
    for (let i = 1; i < rows.length; i++) checkPair(rows[i - 1].balance, rows[i]);
  } else {
    for (let i = rows.length - 2; i >= 0; i--) checkPair(rows[i + 1].balance, rows[i]);
  }

  return { checked_rows: checkedRows, mismatch_count: mismatchCount, order };
}

function detectMonthName(str) {
  if (!str || typeof str !== 'string') return null;
  const lower = str.toLowerCase();
  const iso = lower.match(/\b(\d{4})-(\d{2})\b/);
  if (iso) {
    const mIdx = Number(iso[2]) - 1;
    if (mIdx >= 0 && mIdx < 12) return MONTH_NAMES[mIdx][0].toUpperCase() + MONTH_NAMES[mIdx].slice(1);
  }
  for (const [token, canonical] of Object.entries(MONTH_ABBR_MAP)) {
    if (new RegExp(`\\b${token}\\b`, 'i').test(lower)) return canonical;
  }
  return null;
}

/**
 * 5. Calculate all totals strictly in code (integer paise math) and reconcile against
 *    any printed statement summary totals found on the pages.
 */
export function calculateCodeTotalsAndReconcile(rows, statementTotals = [], skippedPages = []) {
  let totalCreditPaise = 0;
  let totalDebitPaise = 0;
  let needsReviewCount = 0;
  let unreadableFieldsCount = 0;
  let doubtfulDuplicateCount = 0;

  // Sort statement summary sections by page so relative dates ("Yesterday", "5 hours ago")
  // can be associated with the section they sit under for period reconciliation
  const sortedSummaries = [...(statementTotals || [])].sort((a, b) => (a.page || 0) - (b.page || 0));

  const findSectionMonthForPage = (pageNum) => {
    if (pageNum == null || sortedSummaries.length === 0) return null;
    let activeMonth = null;
    for (const s of sortedSummaries) {
      if ((s.page || 0) <= pageNum) {
        activeMonth = detectMonthName(s.month || s.label);
      } else {
        break;
      }
    }
    return activeMonth;
  };

  const periodBuckets = {};

  for (const r of rows) {
    if (r.needs_review) needsReviewCount += 1;
    if (r.doubtful_duplicate) doubtfulDuplicateCount += 1;
    if (!r.date || !r.payee || r.amount == null || !r.type) unreadableFieldsCount += 1;

    const paise = r.amount != null && Number.isFinite(Number(r.amount)) ? Math.round(Number(r.amount) * 100) : 0;
    const isCredit = r.type === 'credit' || r.type === 'income';
    const isDebit = r.type === 'debit' || r.type === 'expense';

    if (isCredit) totalCreditPaise += paise;
    else if (isDebit) totalDebitPaise += paise;

    const periodMonth =
      detectMonthName(r.date) ||
      detectMonthName(r.date_raw) ||
      findSectionMonthForPage(r.page) ||
      'Unassigned';

    if (!periodBuckets[periodMonth]) {
      periodBuckets[periodMonth] = { debitPaise: 0, creditPaise: 0, count: 0 };
    }
    periodBuckets[periodMonth].count += 1;
    if (isCredit) periodBuckets[periodMonth].creditPaise += paise;
    else if (isDebit) periodBuckets[periodMonth].debitPaise += paise;
  }

  const periodTotals = Object.entries(periodBuckets).map(([period, b]) => ({
    period,
    count: b.count,
    total_debit: b.debitPaise / 100,
    total_credit: b.creditPaise / 100,
    net_flow: (b.creditPaise - b.debitPaise) / 100,
  }));

  const hasSkipped = Array.isArray(skippedPages) && skippedPages.length > 0;

  // Compare each printed statement total against our code-calculated total
  const periodChecks = sortedSummaries.map((st) => {
    const targetMonth = detectMonthName(st.month || st.label);
    const bucket = targetMonth
      ? periodBuckets[targetMonth] || { debitPaise: 0, creditPaise: 0, count: 0 }
      : { debitPaise: totalDebitPaise, creditPaise: totalCreditPaise, count: rows.length };

    const calcDebit = bucket.debitPaise / 100;
    const calcCredit = bucket.creditPaise / 100;

    let debitDiff = null;
    let debitStatus = 'not_shown';
    if (st.total_debit !== null && st.total_debit !== undefined) {
      debitDiff = Math.round((calcDebit - st.total_debit) * 100) / 100;
      if (Math.abs(debitDiff) <= TOTAL_MATCH_TOLERANCE) debitStatus = 'matched';
      else debitStatus = hasSkipped ? 'partial' : 'mismatch';
    }

    let creditDiff = null;
    let creditStatus = 'not_shown';
    if (st.total_credit !== null && st.total_credit !== undefined) {
      creditDiff = Math.round((calcCredit - st.total_credit) * 100) / 100;
      if (Math.abs(creditDiff) <= TOTAL_MATCH_TOLERANCE) creditStatus = 'matched';
      else if (calcCredit === 0 && bucket.count > 0) creditStatus = 'not_in_pages';
      else creditStatus = hasSkipped ? 'partial' : 'mismatch';
    }

    return {
      label: st.label,
      month: targetMonth,
      page: st.page,
      extracted_rows: bucket.count,
      statement_debit: st.total_debit,
      calculated_debit: calcDebit,
      debit_diff: debitDiff,
      debit_status: debitStatus,
      statement_credit: st.total_credit,
      calculated_credit: calcCredit,
      credit_diff: creditDiff,
      credit_status: creditStatus,
      statement_net: st.net_total,
    };
  });

  return {
    total_inflow: totalCreditPaise / 100,
    total_outflow: totalDebitPaise / 100,
    net_impact: (totalCreditPaise - totalDebitPaise) / 100,
    needs_review_count: needsReviewCount,
    unreadable_fields_count: unreadableFieldsCount,
    doubtful_duplicate_count: doubtfulDuplicateCount,
    period_totals: periodTotals,
    period_checks: periodChecks,
  };
}

/**
 * Full deterministic post-processing pipeline for merged batches.
 */
export function mergeAndAuditExtractedDocument({
  rawTransactions = [],
  statementTotals = [],
  pageSummaries = [],
  skippedPages = [],
  existingLedger = [],
}) {
  // Sort raw rows by page (preserving original within-page reading order)
  const indexed = rawTransactions.map((r, i) => ({ r, i }));
  indexed.sort((a, b) => (a.r.page ?? 0) - (b.r.page ?? 0) || a.i - b.i);
  const ordered = indexed.map((x) => x.r);

  // 1. Stitch split rows across page boundaries
  const { rows: stitchedRows, stitchedCount } = stitchSplitRows(ordered);

  // 2. Remove consecutive-page overlapping screenshot duplicates
  const { rows: dedupedRows, removedOverlaps } = removeOverlappingScreenshotDuplicates(stitchedRows);

  // 3. Flag doubtful duplicates without deleting them
  const { rows: flaggedRows, doubtfulCount } = flagDoubtfulDuplicates(dedupedRows, existingLedger);

  // 4. Verify running balances wherever balance column exists
  const balanceAudit = verifyMergedRunningBalances(flaggedRows);

  // 5. Deduplicate statement totals by (page, label)
  const seenTotals = new Set();
  const cleanTotals = [];
  for (const st of statementTotals || []) {
    const key = `${st.page}|${(st.label || '').toLowerCase()}`;
    if (!seenTotals.has(key)) {
      seenTotals.add(key);
      cleanTotals.push(st);
    }
  }

  // 6. Compute all totals strictly in code and reconcile against statement totals
  const codeTotals = calculateCodeTotalsAndReconcile(flaggedRows, cleanTotals, skippedPages);

  // Deduplicate page summaries
  const summaryByPage = new Map();
  for (const ps of pageSummaries || []) {
    if (ps && ps.page != null && ps.summary) {
      summaryByPage.set(ps.page, ps.summary);
    }
  }
  const cleanSummaries = Array.from(summaryByPage.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([page, summary]) => ({ page, summary }));

  return {
    transactions: flaggedRows,
    statement_totals: cleanTotals,
    page_summaries: cleanSummaries,
    balance_audit: balanceAudit,
    stitched_split_rows: stitchedCount,
    overlap_duplicates_removed: removedOverlaps.length,
    removed_overlaps: removedOverlaps,
    doubtful_duplicates_flagged: doubtfulCount,
    ...codeTotals,
  };
}
