import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  mergeAndAuditExtractedDocument,
  verifyMergedRunningBalances,
} from './documentMerger';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

// Keep every JSON batch payload comfortably below Vercel's 4.5 MB serverless body limit
export const VERCEL_SAFE_BATCH_BYTES = 3.1 * 1024 * 1024;
export const DEFAULT_PAGES_PER_BATCH = 4; // 3-5 pages per batch
export const MAX_PAGES_PER_BATCH = 5;

const IMAGE_EXTENSIONS = new Set([
  'jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'tiff', 'tif', 'heic', 'heif',
]);

export function isPdfFile(file) {
  if (!file || typeof file.name !== 'string') return false;
  return file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
}

export function isImageFile(file) {
  if (!file || typeof file.name !== 'string') return false;
  const ext = file.name.toLowerCase().split('.').pop();
  return IMAGE_EXTENSIONS.has(ext) || (typeof file.type === 'string' && file.type.startsWith('image/'));
}

/**
 * Renders a PDF in the browser using pdf.js:
 *  - Extracts each page's embedded text layer (when one exists)
 *  - Renders each page to a crisp, compressed JPEG image (resized so batches stay < 4.5 MB)
 *  - Handles password-protected PDFs cleanly without storing the password
 */
export async function renderPdfToMultimodalPages(file, { password = null, onProgress = null } = {}) {
  const arrayBuffer = await file.arrayBuffer();
  const data = new Uint8Array(arrayBuffer);

  const loadingTask = pdfjsLib.getDocument({
    data,
    password: password || undefined,
    useSystemFonts: true,
    isEvalSupported: false,
  });

  let pdfDoc;
  try {
    pdfDoc = await loadingTask.promise;
  } catch (err) {
    const name = String(err?.name || '');
    const msg = String(err?.message || '').toLowerCase();
    if (name === 'PasswordException' || msg.includes('password') || err?.code === 1 || err?.code === 2) {
      const isWrong = err?.code === 2 || msg.includes('incorrect');
      const pwErr = new Error(
        isWrong
          ? `Incorrect password for '${file.name}'. Please try again.`
          : `'${file.name}' is password-protected. Please enter its password to unlock it.`
      );
      pwErr.code = isWrong ? 'PDF_PASSWORD_INVALID' : 'PDF_PASSWORD_REQUIRED';
      pwErr.filename = file.name;
      throw pwErr;
    }
    throw new Error(`Unable to open '${file.name}'. The file may be corrupted or not a valid PDF.`);
  }

  const totalPages = pdfDoc.numPages;
  if (!totalPages) {
    throw new Error(`'${file.name}' contains 0 pages.`);
  }

  const renderedPages = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    if (onProgress) {
      onProgress({
        phase: 'rendering',
        filename: file.name,
        currentPage: pageNum,
        totalPages,
        message: `Preparing page ${pageNum} of ${totalPages}...`,
      });
    }

    const page = await pdfDoc.getPage(pageNum);

    // 1. Extract native text layer (if one exists)
    let textLayer = '';
    try {
      const textContent = await page.getTextContent();
      const lines = [];
      let currentLine = [];
      let lastY = null;
      for (const item of textContent.items || []) {
        if (!item || typeof item.str !== 'string') continue;
        const str = item.str.trim();
        if (!str) continue;
        const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          if (currentLine.length) lines.push(currentLine.join(' '));
          currentLine = [str];
        } else {
          currentLine.push(str);
        }
        if (y !== null) lastY = y;
      }
      if (currentLine.length) lines.push(currentLine.join(' '));
      textLayer = lines.join('\n').trim();
    } catch {
      textLayer = '';
    }

    // 2. Render page to offscreen canvas at readable resolution (crisp numbers, small JPEG)
    const baseViewport = page.getViewport({ scale: 1 });
    const maxWidth = 1050;
    const maxHeight = 1550;
    const scale = Math.min(2.0, maxWidth / baseViewport.width, maxHeight / baseViewport.height);
    const viewport = page.getViewport({ scale: Math.max(0.75, scale) });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    let quality = 0.76;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    let imageBase64 = dataUrl.slice(dataUrl.indexOf(',') + 1);

    // Keep single page image well under 900 KB so 3-5 page batches stay safely under 4.5 MB
    if (imageBase64.length > 900 * 1024) {
      quality = 0.62;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
      imageBase64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    }

    // Free canvas memory promptly on 50+ page PDFs
    canvas.width = 0;
    canvas.height = 0;
    if (typeof page.cleanup === 'function') page.cleanup();

    renderedPages.push({
      page: pageNum,
      mimeType: 'image/jpeg',
      imageBase64,
      textLayer,
      approxBytes: imageBase64.length + textLayer.length + 256,
    });
  }

  if (typeof pdfDoc.destroy === 'function') {
    try {
      await pdfDoc.destroy();
    } catch {
      // ignore cleanup error
    }
  }

  return { totalPages, pages: renderedPages };
}

/**
 * Compresses a standalone uploaded image file (JPG/PNG/WEBP/etc.) in the browser
 * so large mobile photos stay crisp and comfortably under Vercel's 4.5 MB body cap.
 */
export async function compressImageFileForUpload(file, pageNum = 1) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Unable to decode image '${file.name}'.`));
      el.src = objectUrl;
    });

    const maxDim = 1550;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1000) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1000) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    let imageBase64 = dataUrl.slice(dataUrl.indexOf(',') + 1);

    if (imageBase64.length > 2.2 * 1024 * 1024) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.62);
      imageBase64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    }

    canvas.width = 0;
    canvas.height = 0;

    return {
      page: pageNum,
      mimeType: 'image/jpeg',
      imageBase64,
      textLayer: '',
      approxBytes: imageBase64.length + 256,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Packs rendered pages into batches of 3-5 pages (default 4) while guaranteeing every
 * HTTP request JSON body stays strictly below VERCEL_SAFE_BATCH_BYTES (< 4.5 MB limit).
 */
export function createPageBatches(pages, { targetBatchSize = DEFAULT_PAGES_PER_BATCH, maxBatchBytes = VERCEL_SAFE_BATCH_BYTES } = {}) {
  const cappedSize = Math.max(1, Math.min(MAX_PAGES_PER_BATCH, targetBatchSize));
  const batches = [];
  let current = [];
  let currentBytes = 1024; // JSON envelope overhead

  for (const page of pages) {
    const pageBytes = page.approxBytes || ((page.imageBase64?.length || 0) + (page.textLayer?.length || 0) + 256);
    if (
      current.length > 0 &&
      (current.length >= cappedSize || currentBytes + pageBytes > maxBatchBytes)
    ) {
      batches.push({
        batchIndex: batches.length,
        startPage: current[0].page,
        endPage: current[current.length - 1].page,
        pages: current,
        approxBytes: currentBytes,
      });
      current = [];
      currentBytes = 1024;
    }
    current.push(page);
    currentBytes += pageBytes;
  }

  if (current.length > 0) {
    batches.push({
      batchIndex: batches.length,
      startPage: current[0].page,
      endPage: current[current.length - 1].page,
      pages: current,
      approxBytes: currentBytes,
    });
  }

  return batches;
}

export { mergeAndAuditExtractedDocument, verifyMergedRunningBalances };
