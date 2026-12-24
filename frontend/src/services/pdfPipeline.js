import { PDFDocument } from 'pdf-lib';

// Keep each upload safely below Vercel's 4.5 MB serverless request payload limit
export const VERCEL_SAFE_PAYLOAD_BYTES = 3.5 * 1024 * 1024;
const DEFAULT_CLIENT_CHUNK_PAGES = 5;
const BALANCE_TOLERANCE = 0.02;

/**
 * Splits a large PDF (> 3.5 MB) into non-overlapping valid PDF page chunks
 * so every HTTP request stays comfortably under Vercel's 4.5 MB request size limit.
 *
 * Returns null if the file is small enough to upload directly OR is encrypted
 * (so the server handles password prompt / decryption).
 */
export async function splitLargePdfForUpload(file, maxChunkBytes = VERCEL_SAFE_PAYLOAD_BYTES) {
  const isPdf = file && typeof file.name === 'string' && file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf || file.size <= maxChunkBytes) {
    return null;
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  let srcDoc;
  try {
    srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    if (msg.includes('encrypt')) {
      // Encrypted PDFs cannot be split by pdf-lib without decryption; let server return PDF_PASSWORD_REQUIRED
      return null;
    }
    throw new Error(`Unable to read PDF '${file.name}': ${err.message}`);
  }

  const totalPages = srcDoc.getPageCount();
  if (totalPages === 0) {
    throw new Error(`'${file.name}' has 0 pages.`);
  }

  const queue = [];
  for (let s = 0; s < totalPages; s += DEFAULT_CLIENT_CHUNK_PAGES) {
    queue.push([s, Math.min(totalPages - 1, s + DEFAULT_CLIENT_CHUNK_PAGES - 1)]);
  }

  const chunks = [];
  while (queue.length > 0) {
    const [startIdx, endIdx] = queue.shift();
    const chunkDoc = await PDFDocument.create();
    const pageIndices = [];
    for (let i = startIdx; i <= endIdx; i++) pageIndices.push(i);
    const copied = await chunkDoc.copyPages(srcDoc, pageIndices);
    copied.forEach((p) => chunkDoc.addPage(p));
    const chunkBytes = await chunkDoc.save();

    if (chunkBytes.byteLength > maxChunkBytes && startIdx < endIdx) {
      const mid = Math.floor((startIdx + endIdx) / 2);
      queue.unshift([mid + 1, endIdx]);
      queue.unshift([startIdx, mid]);
    } else if (chunkBytes.byteLength > 4.4 * 1024 * 1024 && startIdx === endIdx) {
      throw new Error(
        `Page ${startIdx + 1} of '${file.name}' is ${(chunkBytes.byteLength / (1024 * 1024)).toFixed(1)} MB on its own, which exceeds Vercel's 4.5 MB single-request limit. Please compress the scan or upload via the FastAPI backend.`
      );
    } else {
      const chunkFile = new File([chunkBytes], file.name, { type: 'application/pdf' });
      chunks.push({
        file: chunkFile,
        pageOffset: startIdx + 1,
        startPage: startIdx + 1,
        endPage: endIdx + 1,
        totalPages,
      });
    }
  }

  return chunks;
}

/**
 * Deduplicates only exact carry-over duplicate rows across an adjacent chunk boundary.
 */
export function dedupeBoundaryRows(accumulated, chunkRows, boundaryPage) {
  if (!accumulated.length || !chunkRows.length) return chunkRows;

  const sig = (r) =>
    JSON.stringify([
      r.date ?? null,
      (r.description || '').toLowerCase().replace(/[^a-z0-9]/g, ''),
      r.amount ?? null,
      r.type ?? null,
      r.balance ?? null,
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

/**
 * Full-statement running balance check after merging client-side chunks:
 * previous_balance + credit - debit == current_balance (tolerance 0.02).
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
    if (prevBal === null || prevBal === undefined || currBal === null || currBal === undefined || delta === null) {
      return;
    }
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

  return { checked_rows: checkedRows, mismatch_count: mismatchCount, order };
}
