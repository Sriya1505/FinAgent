import React, { useState, useRef } from 'react';
import {
  X,
  UploadCloud,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  FileCode,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  Check,
  Trash2,
  Plus,
  MessageSquare,
  Send,
  Calendar,
  Scale,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../services/api';

const CATEGORIES = [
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

const MONTH_INDEX = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

function resolveDateWithConfirmedYear(dateRaw, yearStr) {
  if (!dateRaw || !/^\d{4}$/.test(yearStr)) return null;
  const s = String(dateRaw)
    .trim()
    .toLowerCase()
    .replace(/(\d+)(st|nd|rd|th)\b/g, '$1')
    .replace(/[,·\-/]+/g, ' ')
    .replace(/\s+/g, ' ');
  // Match "16 November", "16 Nov 2:30 pm", "16 nov at 4 pm"
  let m = s.match(/\b0?(\d{1,2})\s+([a-z]{3,9})\b/);
  if (m && MONTH_INDEX[m[2]]) {
    const dayNum = Number(m[1]);
    if (dayNum >= 1 && dayNum <= 31) {
      return `${yearStr}-${MONTH_INDEX[m[2]]}-${String(dayNum).padStart(2, '0')}`;
    }
  }
  // Match "November 16" or "Nov 16 14:20"
  m = s.match(/\b([a-z]{3,9})\s+0?(\d{1,2})\b/);
  if (m && MONTH_INDEX[m[1]]) {
    const dayNum = Number(m[2]);
    if (dayNum >= 1 && dayNum <= 31) {
      return `${yearStr}-${MONTH_INDEX[m[1]]}-${String(dayNum).padStart(2, '0')}`;
    }
  }
  return null;
}

function isRowIncomplete(t) {
  return (
    !t ||
    !t.date ||
    t.amount === null ||
    t.amount === undefined ||
    Number(t.amount) <= 0 ||
    !t.type
  );
}

export default function UploadDocumentModal({ isOpen, onClose, onSuccess }) {
  // Stages: 'upload' -> 'processing' -> 'review' -> 'success'
  const [stage, setStage] = useState('upload');
  const [stagedFiles, setStagedFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  // Extracted data state
  const [extractedData, setExtractedData] = useState(null);
  const [extractedTransactions, setExtractedTransactions] = useState([]);
  const [selectedIndices, setSelectedIndices] = useState(new Set());
  const [reviewTab, setReviewTab] = useState('transactions'); // 'transactions' | 'qa'
  const [rowFilter, setRowFilter] = useState('all'); // 'all' | 'review' | 'duplicates'
  const [confirmYearInput, setConfirmYearInput] = useState(String(new Date().getFullYear()));
  const [retryingSkipped, setRetryingSkipped] = useState(false);

  // Document Q&A state
  const [qaMessages, setQaMessages] = useState([]);
  const [qaInput, setQaInput] = useState('');
  const [qaLoading, setQaLoading] = useState(false);
  const [qaError, setQaError] = useState(null);

  // Ephemeral in-memory password prompt for locked PDFs (NEVER persisted anywhere)
  const [lockedFilePrompt, setLockedFilePrompt] = useState(null);
  const [pdfPassword, setPdfPassword] = useState('');
  const [progressInfo, setProgressInfo] = useState(null);

  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setStage('upload');
    setStagedFiles([]);
    setExtractedData(null);
    setExtractedTransactions([]);
    setSelectedIndices(new Set());
    setReviewTab('transactions');
    setRowFilter('all');
    setQaMessages([]);
    setQaInput('');
    setQaError(null);
    setLockedFilePrompt(null);
    setPdfPassword('');
    setProgressInfo(null);
    setError(null);
    setLoading(false);
    setRetryingSkipped(false);
    onClose();
  };

  const getFormatIcon = (filename) => {
    const ext = filename.split('.').pop().toLowerCase();
    if (['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif', 'bmp', 'tiff', 'tif'].includes(ext)) {
      return <ImageIcon className="w-5 h-5 text-[#4338CA]" />;
    }
    if (['csv', 'xls', 'xlsx', 'xlsm', 'ods'].includes(ext)) {
      return <FileSpreadsheet className="w-5 h-5 text-[var(--color-inflow)]" />;
    }
    if (['pdf', 'doc', 'docx', 'txt', 'rtf'].includes(ext)) {
      return <FileText className="w-5 h-5 text-[#4338CA]" />;
    }
    if (['json', 'xml'].includes(ext)) {
      return <FileCode className="w-5 h-5 text-[var(--color-warning-text)]" />;
    }
    return <FileText className="w-5 h-5 text-[var(--color-text-secondary)]" />;
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const addFiles = (files) => {
    setError(null);
    const newFiles = Array.from(files);

    // Allow large PDFs up to 50 MB because browser pdf.js renders & compresses pages into <4.5 MB batches
    for (const f of newFiles) {
      if (f.size > 50 * 1024 * 1024) {
        setError(`File '${f.name}' exceeds the 50 MB size limit.`);
        return;
      }
    }

    setStagedFiles((prev) => {
      const existingNames = new Set(prev.map((p) => p.name));
      const filtered = newFiles.filter((f) => !existingNames.has(f.name));
      return [...prev, ...filtered];
    });
  };

  const removeFile = (idx) => {
    setStagedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  };

  const applyExtractionResult = (res) => {
    setExtractedData(res);
    const txs = Array.isArray(res.transactions) ? res.transactions : [];
    setExtractedTransactions(txs);

    // Auto-select all non-duplicate rows by default; doubtful duplicates remain visible & unchecked for review
    const initialSelected = new Set();
    txs.forEach((t, i) => {
      if (!t.doubtful_duplicate && !t.is_duplicate) initialSelected.add(i);
    });
    if (initialSelected.size === 0 && txs.length > 0) {
      txs.forEach((_, i) => initialSelected.add(i));
    }
    setSelectedIndices(initialSelected);
  };

  // STEP 1: Process and Extract Documents with Multimodal Vision Pipeline
  const handleProcessDocuments = async (overridePassword = null) => {
    if (stagedFiles.length === 0) {
      setError('Please select at least one financial document or image to upload.');
      return;
    }

    const activePassword = typeof overridePassword === 'string' ? overridePassword : (pdfPassword || null);

    setLoading(true);
    setStage('processing');
    setError(null);
    setProgressInfo(null);
    setQaMessages([]);
    setQaError(null);

    try {
      const res = await api.parseFinancialDocuments(stagedFiles, {
        password: activePassword,
        onProgress: (info) => setProgressInfo(info),
      });
      setLockedFilePrompt(null);
      applyExtractionResult(res);
      setReviewTab('transactions');
      setRowFilter('all');
      setStage('review');
    } catch (err) {
      if (err && (err.code === 'PDF_PASSWORD_REQUIRED' || err.code === 'PDF_PASSWORD_INVALID')) {
        setLockedFilePrompt({
          filename: err.filename || stagedFiles[0]?.name || 'PDF document',
          message: err.message,
        });
        setError(err.code === 'PDF_PASSWORD_INVALID' ? err.message : null);
      } else {
        setLockedFilePrompt(null);
        setError(err?.message || 'Failed to extract transactions from the provided documents.');
      }
      setStage('upload');
    } finally {
      // Never retain PDF password in memory after request completes
      setPdfPassword('');
      setProgressInfo(null);
      setLoading(false);
    }
  };

  // Retry only the failed/skipped batches while preserving already-extracted results
  const handleRetrySkipped = async () => {
    if (!extractedData || !extractedData.failed_batches?.length || retryingSkipped) return;
    setRetryingSkipped(true);
    setError(null);
    try {
      const updated = await api.retrySkippedDocumentBatches(extractedData, {
        onProgress: (info) => setProgressInfo(info),
      });
      applyExtractionResult(updated);
    } catch (err) {
      setError(err?.message || 'Retrying skipped pages failed.');
    } finally {
      setRetryingSkipped(false);
      setProgressInfo(null);
    }
  };

  // Apply user-confirmed year ONLY to rows flagged with year_missing (never AI-guessed)
  const handleApplyConfirmedYear = () => {
    if (!/^\d{4}$/.test(confirmYearInput)) {
      setError('Please enter a valid 4-digit year (e.g. 2025 or 2026).');
      return;
    }
    setError(null);
    setExtractedTransactions((prev) =>
      prev.map((tx) => {
        if (tx.date || !tx.date_raw) return tx;
        const resolved = resolveDateWithConfirmedYear(tx.date_raw, confirmYearInput);
        if (!resolved) return tx;
        const nextReasons = (tx.review_reasons || []).filter((r) => !r.toLowerCase().includes('missing year'));
        return {
          ...tx,
          date: resolved,
          year_missing: false,
          review_reasons: nextReasons,
          needs_review: nextReasons.length > 0,
        };
      })
    );
  };

  // Document Q&A submission
  const handleAskQuestion = async (questionOverride = null) => {
    const q = (typeof questionOverride === 'string' ? questionOverride : qaInput).trim();
    if (!q || qaLoading) return;

    const nextHistory = [...qaMessages, { role: 'user', content: q }];
    setQaMessages(nextHistory);
    setQaInput('');
    setQaError(null);
    setQaLoading(true);

    try {
      const res = await api.askDocumentQuestion({
        question: q,
        history: qaMessages.slice(-6),
        extractedData,
        transactions: extractedTransactions,
      });
      setQaMessages([
        ...nextHistory,
        {
          role: 'assistant',
          content: res.answer,
          citations: Array.isArray(res.citations) ? res.citations : [],
        },
      ]);
    } catch (err) {
      setQaError(err?.message || 'Unable to answer your question about this document.');
    } finally {
      setQaLoading(false);
    }
  };

  // Toggle selection
  const toggleSelect = (idx) => {
    const next = new Set(selectedIndices);
    if (next.has(idx)) next.delete(idx);
    else next.add(idx);
    setSelectedIndices(next);
  };

  const toggleSelectAll = () => {
    if (selectedIndices.size === extractedTransactions.length) {
      setSelectedIndices(new Set());
    } else {
      setSelectedIndices(new Set(extractedTransactions.map((_, i) => i)));
    }
  };

  // Inline editing of extracted rows
  const handleUpdateTx = (idx, field, value) => {
    setExtractedTransactions((prev) => {
      const copy = [...prev];
      const updated = { ...copy[idx], [field]: value };
      if (field === 'payee') updated.description = value;
      if (field === 'description') updated.payee = value;
      if (field === 'date' && value) updated.year_missing = false;
      copy[idx] = updated;
      return copy;
    });
  };

  const handleDeleteRow = (idx) => {
    setExtractedTransactions((prev) => prev.filter((_, i) => i !== idx));
    const next = new Set();
    selectedIndices.forEach((i) => {
      if (i < idx) next.add(i);
      else if (i > idx) next.add(i - 1);
    });
    setSelectedIndices(next);
  };

  const handleAddManualRow = () => {
    const newTx = {
      date: new Date().toISOString().split('T')[0],
      date_raw: null,
      year_missing: false,
      payee: 'Transaction',
      description: 'Transaction',
      category: 'Miscellaneous',
      type: 'debit',
      amount: 100,
      confidence: 1,
      page: null,
      is_duplicate: false,
      doubtful_duplicate: false,
      needs_review: false,
      review_reasons: [],
    };
    setExtractedTransactions((prev) => {
      const nextList = [...prev, newTx];
      setSelectedIndices((sel) => new Set([...sel, nextList.length - 1]));
      return nextList;
    });
  };

  const runImportForRows = async (rowsToImport) => {
    if (!rowsToImport.length) {
      setError('Please select at least one complete transaction to import.');
      return;
    }

    const toImport = rowsToImport.map((t) => {
      const rawType = String(t.type || '').toLowerCase();
      return {
        date: t.date,
        description: (t.payee || t.description || '').trim() || 'Transaction',
        amount: Number(t.amount),
        type: rawType === 'credit' || rawType === 'income' ? 'income' : 'expense',
        category: t.category || 'Miscellaneous',
        is_recurring: t.is_recurring ? 1 : 0,
      };
    });

    setLoading(true);
    setError(null);
    try {
      await api.confirmImportTransactions(toImport);
      setStage('success');
      setTimeout(() => {
        onSuccess();
        handleClose();
      }, 1200);
    } catch (err) {
      setError(err?.message || 'Failed to import verified transactions.');
    } finally {
      setLoading(false);
    }
  };

  // STEP 2: Confirm and Import Verified Transactions into Ledger
  const handleConfirmImport = async () => {
    const selectedRows = extractedTransactions.filter((_, i) => selectedIndices.has(i));
    if (selectedRows.length === 0) {
      setError('Please select at least one transaction to import.');
      return;
    }

    const incompleteRows = selectedRows.filter(isRowIncomplete);
    if (incompleteRows.length > 0) {
      const firstBad = incompleteRows[0];
      const readyCount = selectedRows.length - incompleteRows.length;
      setReviewTab('transactions');
      setRowFilter('review');
      setError(
        `${incompleteRows.length} selected row(s) (starting at ${firstBad.page ? `p. ${firstBad.page}` : 'Needs Review'}) are missing a full Date, Type, or Amount. Shown below in "Needs Review" — fill in the missing field(s) or skip them to import the ${readyCount} complete row(s).`
      );
      return;
    }

    await runImportForRows(selectedRows);
  };

  const handleSkipIncompleteAndImport = async () => {
    const nextSelected = new Set();
    const readyRows = [];
    extractedTransactions.forEach((t, i) => {
      if (selectedIndices.has(i) && !isRowIncomplete(t)) {
        nextSelected.add(i);
        readyRows.push(t);
      }
    });
    setSelectedIndices(nextSelected);
    await runImportForRows(readyRows);
  };

  const handleUncheckIncompleteOnly = () => {
    const nextSelected = new Set();
    extractedTransactions.forEach((t, i) => {
      if (selectedIndices.has(i) && !isRowIncomplete(t)) {
        nextSelected.add(i);
      }
    });
    setSelectedIndices(nextSelected);
    setError(null);
  };

  // Summary calculation in code (integer paise math)
  const safeExtracted = Array.isArray(extractedTransactions) ? extractedTransactions : [];
  const selectedTxs = safeExtracted.filter((_, i) => selectedIndices.has(i));
  const isCreditType = (t) => t.type === 'credit' || t.type === 'income';
  const isDebitType = (t) => t.type === 'debit' || t.type === 'expense';
  const selectedInflow =
    selectedTxs
      .filter(isCreditType)
      .reduce((acc, t) => acc + Math.round(Number(t.amount || 0) * 100), 0) / 100;
  const selectedOutflow =
    selectedTxs
      .filter(isDebitType)
      .reduce((acc, t) => acc + Math.round(Number(t.amount || 0) * 100), 0) / 100;
  const balanceMismatchCount = safeExtracted.filter((t) => t.balance_mismatch).length;
  const incompleteSelectedCount = selectedTxs.filter(isRowIncomplete).length;
  const readySelectedCount = selectedTxs.length - incompleteSelectedCount;
  const needsReviewCount = safeExtracted.filter(
    (t) => t.needs_review || isRowIncomplete(t) || !(t.payee || t.description)
  ).length;
  const missingYearCount = safeExtracted.filter((t) => !t.date && t.date_raw && resolveDateWithConfirmedYear(t.date_raw, '2025')).length;
  const doubtfulDuplicateCount = safeExtracted.filter((t) => t.doubtful_duplicate || t.is_duplicate).length;
  const hasAnyBalance = safeExtracted.some((t) => t.balance !== null && t.balance !== undefined);
  const hasAnyPage = safeExtracted.some((t) => t.page !== null && t.page !== undefined);
  const skippedPages = Array.isArray(extractedData?.skipped_pages) ? extractedData.skipped_pages : [];
  const periodChecks = Array.isArray(extractedData?.period_checks) ? extractedData.period_checks : [];
  const overlapRemoved = Number(extractedData?.overlap_duplicates_removed || 0);
  const stitchedCount = Number(extractedData?.stitched_split_rows || 0);

  // Filtered rows with original index preserved
  const visibleRows = safeExtracted
    .map((tx, idx) => ({ tx, idx }))
    .filter(({ tx }) => {
      if (rowFilter === 'review') {
        return tx.needs_review || isRowIncomplete(tx) || !(tx.payee || tx.description);
      }
      if (rowFilter === 'duplicates') {
        return Boolean(tx.doubtful_duplicate || tx.is_duplicate);
      }
      return true;
    });

  // Progress bar percentage
  const progressPct = progressInfo?.totalPages
    ? Math.min(
        100,
        Math.round(
          progressInfo.phase === 'rendering'
            ? (progressInfo.currentPage / progressInfo.totalPages) * 35
            : 35 + ((progressInfo.currentPage || 0) / progressInfo.totalPages) * 65
        )
      )
    : 15;

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div
        className={`bg-[var(--color-surface)] rounded-t-3xl sm:rounded-3xl w-full border border-[var(--color-border)] shadow-xs overflow-hidden relative hud-corner transition-all duration-300 max-h-[92dvh] sm:max-h-[90vh] flex flex-col ${
          stage === 'review' ? 'max-w-5xl' : 'max-w-2xl'
        }`}
      >
        {/* Top Pastel Accent Bar */}
        <div className="h-1.5 bg-[var(--color-primary)] border-b border-[var(--color-border-strong)]"></div>

        {/* Modal Header */}
        <div className="p-6 pb-4 border-b border-[var(--color-border)] flex items-center justify-between bg-[var(--color-bg)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[#4338CA] flex items-center justify-center shadow-xs">
              <UploadCloud className="w-5 h-5 text-[#4338CA]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-[var(--color-text-main)] text-lg tracking-tight">
                  Upload Financial Documents
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] tabular-nums font-bold bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)]">
                  MULTIMODAL AI VISION
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums mt-0.5">
                Bank statements, payment screenshots, scanned or tilted photos, receipts, & tables
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-xl text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-sidebar)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Error Notification */}
        {error && (
          <div className="mx-6 mt-4 p-3.5 rounded-xl bg-[var(--color-accent-peach)] border border-[#F2BEB0] text-[var(--color-outflow)] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-[var(--color-outflow)] mt-0.5" />
              <span className="font-medium leading-relaxed">{error}</span>
            </div>
            {stage === 'review' && incompleteSelectedCount > 0 && readySelectedCount > 0 && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleUncheckIncompleteOnly}
                  className="px-3 py-1.5 rounded-lg bg-[var(--color-surface)] hover:bg-[var(--color-bg)] border border-[#F2BEB0] text-[var(--color-outflow)] font-bold text-[11px] cursor-pointer"
                >
                  Uncheck {incompleteSelectedCount}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleSkipIncompleteAndImport}
                  className="px-3 py-1.5 rounded-lg bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] text-[var(--color-primary-text)] font-extrabold text-[11px] cursor-pointer disabled:opacity-50"
                >
                  Skip {incompleteSelectedCount} &amp; Import {readySelectedCount} Ready
                </button>
              </div>
            )}
          </div>
        )}

        {/* ================= STAGE 1: UPLOAD & STAGE ================= */}
        {stage === 'upload' && (
          <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`p-8 border-2 border-dashed rounded-3xl text-center cursor-pointer transition-all relative overflow-hidden group ${
                isDragging
                  ? 'border-[var(--color-focus-ring)] bg-[var(--color-accent-sky)] shadow-xs'
                  : 'border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-sidebar)]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.xlsm,.ods,.csv,.rtf,.txt,.json,.xml"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) addFiles(e.target.files);
                }}
              />

              <div className="space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[#4338CA] flex items-center justify-center mx-auto group-hover:scale-105 transition-transform shadow-xs">
                  <UploadCloud className="w-7 h-7" />
                </div>
                <div>
                  <h4 className="text-[var(--color-text-main)] font-bold text-base">
                    Drag and drop your financial files here, or{' '}
                    <span className="text-[#4338CA] underline">Browse Files</span>
                  </h4>
                  <p className="text-xs text-[var(--color-text-secondary)] tabular-nums mt-1">
                    Multi-page PDFs (rendered &amp; batched automatically in browser) · Mobile screenshots &amp; scans supported
                  </p>
                </div>
              </div>
            </div>

            {/* Supported Formats Grid */}
            <div className="p-4 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#4338CA] tabular-nums">
                <Sparkles className="w-3.5 h-3.5 text-[#4338CA]" />
                <span>Multimodal Document Understanding (No Templates Needed):</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
                <div className="p-2 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                  <span className="text-[#4338CA] font-bold block">PDF Statements</span>
                  <span className="text-[var(--color-text-secondary)] text-[10px]">Digital, scanned, &amp; multi-page</span>
                </div>
                <div className="p-2 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                  <span className="text-[#4338CA] font-bold block">App Screenshots</span>
                  <span className="text-[var(--color-text-secondary)] text-[10px]">UPI, wallets, &amp; overlapping scrolls</span>
                </div>
                <div className="p-2 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                  <span className="text-[var(--color-inflow)] font-bold block">Photos &amp; Receipts</span>
                  <span className="text-[var(--color-text-secondary)] text-[10px]">JPG, PNG, WEBP, tilted scans</span>
                </div>
                <div className="p-2 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                  <span className="text-[var(--color-warning-text)] font-bold block">Tables &amp; Exports</span>
                  <span className="text-[var(--color-text-secondary)] text-[10px]">Multi-column, CSV, XLSX, JSON</span>
                </div>
              </div>
            </div>

            {/* Staged File List */}
            {stagedFiles.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs tabular-nums font-bold text-[var(--color-text-secondary)]">
                  <span>Selected Documents ({stagedFiles.length}):</span>
                  <button
                    onClick={() => setStagedFiles([])}
                    className="text-[var(--color-outflow)] hover:underline text-[11px]"
                  >
                    Clear All
                  </button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {stagedFiles.map((file, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] flex items-center justify-between gap-3 text-xs tabular-nums"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {getFormatIcon(file.name)}
                        <div className="min-w-0">
                          <p className="font-bold text-[var(--color-text-main)] truncate">{file.name}</p>
                          <span className="text-[10px] text-[var(--color-text-secondary)]">
                            {formatFileSize(file.size)} · {file.name.split('.').pop().toUpperCase()}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFile(idx);
                        }}
                        className="p-1 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-outflow)] hover:bg-[var(--color-accent-peach)] transition-colors"
                        title="Remove file"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Locked PDF Password Prompt */}
            {lockedFilePrompt && (
              <div className="p-4 rounded-2xl bg-[var(--color-accent-butter)] border border-[#EBD89B] space-y-3 tabular-nums">
                <div className="flex items-start gap-2.5 text-xs text-[var(--color-warning-text)]">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[var(--color-warning-text)] mt-0.5" />
                  <div>
                    <p className="font-bold text-[var(--color-text-main)]">
                      Password Required for {lockedFilePrompt.filename}
                    </p>
                    <p className="text-[11px] text-[var(--color-warning-text)] mt-0.5">
                      Enter the PDF password to unlock it in your browser. Your password is used once in memory and is never stored.
                    </p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    value={pdfPassword}
                    onChange={(e) => setPdfPassword(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && pdfPassword) {
                        e.preventDefault();
                        handleProcessDocuments(pdfPassword);
                      }
                    }}
                    placeholder="Enter PDF password"
                    autoComplete="off"
                    className="flex-1 bg-[var(--color-surface)] border border-[#EBD89B] focus:border-[var(--color-focus-ring)] text-[var(--color-text-main)] placeholder-[var(--color-text-secondary)]/70 text-xs rounded-xl px-3.5 py-2.5 outline-none"
                  />
                  <button
                    type="button"
                    disabled={!pdfPassword || loading}
                    onClick={() => handleProcessDocuments(pdfPassword)}
                    className="px-4 py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] disabled:opacity-50 text-[var(--color-primary-text)] font-extrabold text-xs rounded-xl transition-all shrink-0"
                  >
                    Unlock &amp; Extract
                  </button>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2.5 rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-sidebar)] text-xs font-bold tabular-nums transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={stagedFiles.length === 0 || loading}
                onClick={() => handleProcessDocuments()}
                className="px-6 py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] disabled:opacity-50 text-[var(--color-primary-text)] font-extrabold text-xs tabular-nums rounded-xl shadow-xs transition-all flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Analyze &amp; Extract Transactions</span>
              </button>
            </div>
          </div>
        )}

        {/* ================= STAGE 2: PROCESSING / LIVE PAGE PROGRESS ================= */}
        {stage === 'processing' && (
          <div className="p-10 sm:p-14 text-center space-y-5">
            <div className="relative w-16 h-16 mx-auto">
              <div className="w-16 h-16 rounded-full border-2 border-[var(--color-border)] border-t-[#7B6FE0] animate-spin"></div>
              <div className="absolute inset-0 rounded-full blur-lg bg-[var(--color-accent-lavender)] opacity-70"></div>
            </div>
            <div className="space-y-2 tabular-nums max-w-md mx-auto">
              <h4 className="text-base font-extrabold text-[var(--color-text-main)]">
                Reading Document with Multimodal AI Vision...
              </h4>
              <p className="text-xs font-medium text-[var(--color-text-main)]">
                {progressInfo?.message || 'Preparing pages for vision extraction...'}
              </p>

              {/* Progress Bar */}
              <div className="w-full h-2.5 rounded-full bg-[var(--color-bg)] border border-[var(--color-border)] overflow-hidden mt-3">
                <div
                  className="h-full bg-[#7B6FE0] rounded-full transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[var(--color-text-secondary)] pt-1">
                <span>
                  {progressInfo?.totalPages
                    ? `Page ${progressInfo.currentPage || 1} of ${progressInfo.totalPages}`
                    : 'Initializing...'}
                </span>
                <span>
                  {progressInfo?.extractedSoFar != null
                    ? `${progressInfo.extractedSoFar} rows read so far · ${progressPct}%`
                    : `${progressPct}%`}
                </span>
              </div>

              <p className="text-[11px] text-[#4338CA] pt-1">
                Sending compressed page images + text layers in safe 3–5 page batches (&lt; 4.5 MB each)
              </p>
            </div>
          </div>
        )}

        {/* ================= STAGE 3: REVIEW, RECONCILIATION & DOCUMENT Q&A ================= */}
        {stage === 'review' && (
          <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
            {/* Code-Calculated Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
              <div className="p-3.5 rounded-xl bg-[var(--color-card-lavender)] border border-[var(--color-border)]">
                <span className="text-[10px] uppercase font-bold text-[var(--color-text-secondary)] block">
                  Total Extracted
                </span>
                <span className="text-xl font-black text-[var(--color-text-main)] amount-display">
                  {extractedTransactions.length}{' '}
                  <span className="text-xs font-normal text-[var(--color-text-secondary)]">rows</span>
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--color-card-mint)] border border-[#B2E3CA]">
                <span className="text-[10px] uppercase font-bold text-[var(--color-inflow)] block">
                  Selected Credits (Code)
                </span>
                <span className="text-xl font-black text-[var(--color-inflow)] amount-display">
                  +₹{selectedInflow.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--color-card-peach)] border border-[#F2BEB0]">
                <span className="text-[10px] uppercase font-bold text-[var(--color-outflow)] block">
                  Selected Debits (Code)
                </span>
                <span className="text-xl font-black text-[var(--color-outflow)] amount-display">
                  -₹{selectedOutflow.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--color-card-sky)] border border-[#B2D7FA]">
                <span className="text-[10px] uppercase font-bold text-[#4338CA] block">Net Flow (Code)</span>
                <span
                  className={`text-xl font-black amount-display ${
                    selectedInflow >= selectedOutflow
                      ? 'text-[var(--color-inflow)]'
                      : 'text-[var(--color-outflow)]'
                  }`}
                >
                  {selectedInflow >= selectedOutflow ? '+' : '-'}₹
                  {Math.abs(selectedInflow - selectedOutflow).toLocaleString('en-IN', {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>

            {/* Skipped Pages Warning Banner with Retry Button */}
            {skippedPages.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[var(--color-accent-peach)] border border-[#F2BEB0] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-[var(--color-outflow)] tabular-nums">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      {skippedPages.length} page(s) were skipped after retries (all other pages were kept):
                    </p>
                    <p className="text-[11px] mt-0.5">
                      Pages {skippedPages.map((s) => s.page).join(', ')} — {skippedPages[0]?.reason}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={retryingSkipped}
                  onClick={handleRetrySkipped}
                  className="px-3.5 py-2 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-bg)] border border-[#F2BEB0] text-[var(--color-outflow)] font-bold text-xs flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${retryingSkipped ? 'animate-spin' : ''}`} />
                  <span>{retryingSkipped ? 'Retrying...' : 'Retry Skipped Pages'}</span>
                </button>
              </div>
            )}

            {/* Statement Totals Reconciliation (Code vs Printed Totals) */}
            {periodChecks.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] space-y-2 tabular-nums">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--color-text-main)]">
                  <span className="flex items-center gap-1.5">
                    <Scale className="w-4 h-4 text-[#4338CA]" />
                    Code-Calculated Totals vs Statement Printed Totals
                  </span>
                  <span className="text-[10px] font-medium text-[var(--color-text-secondary)]">
                    Calculated in code, never by the LLM
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {periodChecks.map((pc, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-[11px] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--color-text-main)] truncate">
                          {pc.label} <span className="font-normal text-[var(--color-text-secondary)]">(p. {pc.page})</span>
                        </span>
                        {pc.debit_status === 'matched' ? (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--color-accent-mint)] text-[var(--color-inflow)] font-bold text-[10px]">
                            Matched
                          </span>
                        ) : pc.debit_status === 'mismatch' || pc.debit_status === 'partial' ? (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] font-bold text-[10px]">
                            Diff {pc.debit_diff > 0 ? '+' : ''}₹{Number(pc.debit_diff || 0).toLocaleString('en-IN')}
                          </span>
                        ) : null}
                      </div>
                      {pc.statement_debit != null && (
                        <div className="flex items-center justify-between text-[var(--color-text-secondary)]">
                          <span>Debits: ₹{Number(pc.calculated_debit).toLocaleString('en-IN')}</span>
                          <span>Stmt: ₹{Number(pc.statement_debit).toLocaleString('en-IN')}</span>
                        </div>
                      )}
                      {pc.statement_credit != null && (
                        <div className="flex items-center justify-between text-[var(--color-text-secondary)]">
                          <span>
                            Credits: ₹{Number(pc.calculated_credit).toLocaleString('en-IN')}
                            {pc.credit_status === 'not_in_pages' ? ' (no credit screen)' : ''}
                          </span>
                          <span>Stmt: ₹{Number(pc.statement_credit).toLocaleString('en-IN')}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sub-Tab Bar: Extracted Transactions vs Ask About Document */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReviewTab('transactions')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                    reviewTab === 'transactions'
                      ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)] border border-[var(--color-border-strong)]'
                      : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] border border-[var(--color-border)]'
                  }`}
                >
                  Extracted Transactions ({extractedTransactions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReviewTab('qa')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    reviewTab === 'qa'
                      ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)] border border-[var(--color-border-strong)]'
                      : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] border border-[var(--color-border)]'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Ask About Document (with Page Citations)</span>
                </button>
              </div>

              {/* Merge Audit Pills */}
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] tabular-nums">
                {overlapRemoved > 0 && (
                  <span className="px-2 py-1 rounded-lg bg-[var(--color-accent-mint)] text-[var(--color-inflow)] font-bold">
                    {overlapRemoved} screenshot overlap(s) deduplicated
                  </span>
                )}
                {stitchedCount > 0 && (
                  <span className="px-2 py-1 rounded-lg bg-[var(--color-accent-sky)] text-[#4338CA] font-bold">
                    {stitchedCount} split row(s) stitched
                  </span>
                )}
              </div>
            </div>

            {/* ================= SUB-TAB A: EXTRACTED TRANSACTIONS TABLE ================= */}
            {reviewTab === 'transactions' && (
              <>
                {extractedTransactions.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] text-center space-y-4 tabular-nums">
                    <div className="w-14 h-14 rounded-2xl bg-[var(--color-accent-butter)] border border-[#EBD89B] text-[var(--color-warning-text)] flex items-center justify-center mx-auto">
                      <AlertCircle className="w-7 h-7" />
                    </div>
                    <div className="space-y-1.5 max-w-xl mx-auto">
                      <h4 className="text-[var(--color-text-main)] font-extrabold text-base">
                        0 Transactions Found in Document
                      </h4>
                      <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                        No individual transaction rows were detected. You can add rows manually or upload another document.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={handleAddManualRow}
                        className="px-5 py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] text-[var(--color-primary-text)] font-extrabold text-xs rounded-xl flex items-center gap-2"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Transaction Row</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStage('upload')}
                        className="px-4 py-2.5 border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] font-bold text-xs rounded-xl"
                      >
                        ← Upload Different File
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Missing-Year Confirmation Helper (never auto-guessed!) */}
                    {missingYearCount > 0 && (
                      <div className="p-3 rounded-xl bg-[var(--color-accent-butter)] border border-[#EBD89B] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-[var(--color-warning-text)] tabular-nums">
                        <div className="flex items-start gap-2">
                          <Calendar className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>
                            <strong>{missingYearCount} row(s)</strong> show a date without a year (e.g. &ldquo;16 November&rdquo;). We did not guess the year—confirm a year below or edit dates individually:
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="text"
                            maxLength={4}
                            value={confirmYearInput}
                            onChange={(e) => setConfirmYearInput(e.target.value.replace(/\D/g, ''))}
                            className="w-20 px-2.5 py-1.5 rounded-lg bg-[var(--color-surface)] border border-[#EBD89B] text-[var(--color-text-main)] text-xs font-bold text-center outline-none"
                            placeholder="YYYY"
                          />
                          <button
                            type="button"
                            onClick={handleApplyConfirmedYear}
                            className="px-3 py-1.5 rounded-lg bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-primary-text)] border border-[var(--color-border-strong)] font-bold text-xs"
                          >
                            Apply Year
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Balance Mismatch Warning Banner */}
                    {balanceMismatchCount > 0 && (
                      <div className="p-3 rounded-xl bg-[var(--color-accent-butter)] border border-[#EBD89B] flex items-center gap-2.5 text-xs text-[var(--color-warning-text)] tabular-nums">
                        <AlertCircle className="w-4 h-4 text-[var(--color-warning-text)] shrink-0" />
                        <span>
                          {balanceMismatchCount} row(s) flagged with running-balance mismatch (previous balance + credit − debit ≠ current balance).
                        </span>
                      </div>
                    )}

                    {/* Filter Pills + Row Actions */}
                    <div className="p-3 rounded-xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] flex flex-wrap items-center justify-between gap-2 text-xs text-[#4338CA] tabular-nums">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-[#4338CA] shrink-0 mr-1" />
                        <button
                          type="button"
                          onClick={() => setRowFilter('all')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                            rowFilter === 'all'
                              ? 'bg-[var(--color-surface)] text-[var(--color-text-main)] border-[var(--color-border-strong)]'
                              : 'bg-transparent text-[#4338CA] border-transparent hover:bg-[var(--color-surface)]/60'
                          }`}
                        >
                          All ({safeExtracted.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setRowFilter('review')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                            rowFilter === 'review'
                              ? 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border-[#EBD89B]'
                              : 'bg-transparent text-[#4338CA] border-transparent hover:bg-[var(--color-surface)]/60'
                          }`}
                        >
                          Needs Review ({needsReviewCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => setRowFilter('duplicates')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                            rowFilter === 'duplicates'
                              ? 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border-[#F2BEB0]'
                              : 'bg-transparent text-[#4338CA] border-transparent hover:bg-[var(--color-surface)]/60'
                          }`}
                        >
                          Doubtful Duplicates ({doubtfulDuplicateCount})
                        </button>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={handleAddManualRow}
                          className="px-2.5 py-1 bg-[var(--color-surface)] hover:bg-[var(--color-bg)] text-[#4338CA] border border-[var(--color-border)] rounded-lg text-[11px] font-bold flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Row</span>
                        </button>
                        <button
                          type="button"
                          onClick={toggleSelectAll}
                          className="text-[11px] font-bold text-[#4338CA] hover:underline shrink-0"
                        >
                          {selectedIndices.size === extractedTransactions.length ? 'Deselect All' : 'Select All'}
                        </button>
                      </div>
                    </div>

                    {/* Extracted Transactions Review Table */}
                    <div className="border border-[var(--color-border)] rounded-2xl overflow-hidden max-h-80 overflow-y-auto overflow-x-auto">
                      <table className="w-full text-left text-xs tabular-nums">
                        <thead className="bg-[var(--color-bg)] text-[var(--color-text-secondary)] uppercase text-[10px] tracking-wider border-b border-[var(--color-border)] sticky top-0 z-10">
                          <tr>
                            <th className="py-2.5 px-3 w-10">
                              <input
                                type="checkbox"
                                checked={selectedIndices.size === extractedTransactions.length && extractedTransactions.length > 0}
                                onChange={toggleSelectAll}
                                className="w-3.5 h-3.5 rounded border-[var(--color-border)] cursor-pointer accent-[#6D5FD8]"
                              />
                            </th>
                            {hasAnyPage && <th className="py-2.5 px-2 w-12">Pg</th>}
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3">Payee / Description</th>
                            <th className="py-2.5 px-3">Category</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-2 text-center">Conf</th>
                            <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                            {hasAnyBalance && <th className="py-2.5 px-3 text-right">Balance (₹)</th>}
                            <th className="py-2.5 px-3 w-10"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--color-border)] bg-[var(--color-surface)]">
                          {visibleRows.map(({ tx, idx }) => {
                            const isSelected = selectedIndices.has(idx);
                            const isCredit = isCreditType(tx);
                            const isDebit = isDebitType(tx);
                            const typeLabel = tx.type || 'null';
                            const nextToggleType =
                              tx.type === 'credit'
                                ? 'debit'
                                : tx.type === 'debit'
                                ? 'credit'
                                : tx.type === 'income'
                                ? 'expense'
                                : 'credit';
                            const confPct =
                              typeof tx.confidence === 'number' ? Math.round(tx.confidence * 100) : null;
                            const isFlagged = tx.balance_mismatch || tx.needs_review || tx.doubtful_duplicate;

                            return (
                              <tr
                                key={idx}
                                className={`transition-colors ${
                                  tx.balance_mismatch || tx.doubtful_duplicate
                                    ? 'bg-[var(--color-card-butter)] hover:bg-[var(--color-accent-butter)]'
                                    : isSelected
                                    ? 'hover:bg-[var(--color-card-sky)]'
                                    : 'opacity-50 hover:opacity-75 bg-[var(--color-bg)]'
                                }`}
                              >
                                <td className="py-2.5 px-3">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => toggleSelect(idx)}
                                    className="w-3.5 h-3.5 rounded border-[var(--color-border)] cursor-pointer accent-[#6D5FD8]"
                                  />
                                </td>
                                {hasAnyPage && (
                                  <td className="py-2.5 px-2 text-[10px] font-bold text-[var(--color-text-secondary)] whitespace-nowrap">
                                    {tx.page != null ? `p.${tx.page}` : '—'}
                                  </td>
                                )}
                                <td className="py-2.5 px-3">
                                  <input
                                    type="date"
                                    value={tx.date || ''}
                                    onChange={(e) => handleUpdateTx(idx, 'date', e.target.value || null)}
                                    className={`bg-transparent border rounded px-1.5 py-0.5 text-xs text-[var(--color-text-main)] focus:outline-none focus:border-[var(--color-focus-ring)] ${
                                      !tx.date ? 'border-[#EBD89B]' : 'border-[var(--color-border)]'
                                    }`}
                                  />
                                  {!tx.date && (
                                    <span className="text-[9px] text-[var(--color-warning-text)] block mt-0.5 font-medium">
                                      {tx.date_raw ? `Printed: "${tx.date_raw}" (no year)` : 'Unreadable (null)'}
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 min-w-[180px]">
                                  <input
                                    type="text"
                                    value={tx.payee ?? tx.description ?? ''}
                                    placeholder="Unreadable (null)"
                                    onChange={(e) => handleUpdateTx(idx, 'payee', e.target.value || null)}
                                    className={`w-full bg-transparent border rounded px-1.5 py-0.5 text-xs text-[var(--color-text-main)] focus:outline-none focus:border-[var(--color-focus-ring)] ${
                                      !(tx.payee || tx.description) ? 'border-[#EBD89B]' : 'border-[var(--color-border)]'
                                    }`}
                                  />
                                  {tx.balance_mismatch && (
                                    <span
                                      className="text-[10px] text-[var(--color-warning-text)] block mt-0.5"
                                      title={tx.balance_note}
                                    >
                                      ⚠️ {tx.balance_note || 'Running balance mismatch'}
                                    </span>
                                  )}
                                  {(tx.doubtful_duplicate || tx.is_duplicate) && (
                                    <span
                                      className="text-[10px] text-[var(--color-outflow)] block mt-0.5 font-medium"
                                      title={tx.duplicate_reason}
                                    >
                                      ⚠️ {tx.duplicate_reason || 'Doubtful duplicate — kept for review'}
                                    </span>
                                  )}
                                  {tx.merged_from_pages && tx.merged_from_pages.length > 1 && (
                                    <span className="text-[10px] text-[#4338CA] block mt-0.5">
                                      Stitched across p.{tx.merged_from_pages.join(' & p.')}
                                    </span>
                                  )}
                                  {isFlagged && tx.notes && (
                                    <span className="text-[10px] text-[var(--color-text-secondary)] block mt-0.5">
                                      Note: {tx.notes}
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3">
                                  <select
                                    value={tx.category || ''}
                                    onChange={(e) => handleUpdateTx(idx, 'category', e.target.value || null)}
                                    className="bg-[var(--color-bg)] border border-[var(--color-border)] rounded px-2 py-0.5 text-xs text-[#4338CA] focus:outline-none focus:border-[var(--color-focus-ring)]"
                                  >
                                    {!tx.category && (
                                      <option value="">Unreadable (null)</option>
                                    )}
                                    {CATEGORIES.map((c) => (
                                      <option key={c} value={c}>
                                        {c}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="py-2.5 px-3">
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateTx(idx, 'type', nextToggleType)}
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase transition-colors ${
                                      isCredit
                                        ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA]'
                                        : isDebit
                                        ? 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border border-[#F2BEB0]'
                                        : 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border border-[#EBD89B]'
                                    }`}
                                  >
                                    {typeLabel}
                                  </button>
                                </td>
                                <td className="py-2.5 px-2 text-center">
                                  {confPct !== null ? (
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                        confPct >= 85
                                          ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)]'
                                          : confPct >= 70
                                          ? 'bg-[var(--color-accent-sky)] text-[#4338CA]'
                                          : 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)]'
                                      }`}
                                    >
                                      {confPct}%
                                    </span>
                                  ) : (
                                    <span className="text-[10px] text-[var(--color-text-secondary)]">—</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={tx.amount ?? ''}
                                    placeholder="null"
                                    onChange={(e) => {
                                      const raw = e.target.value;
                                      handleUpdateTx(idx, 'amount', raw === '' ? null : parseFloat(raw) || 0);
                                    }}
                                    className={`w-24 bg-transparent border rounded px-1.5 py-0.5 text-xs text-right font-bold text-[var(--color-text-main)] focus:outline-none focus:border-[var(--color-focus-ring)] ${
                                      tx.amount == null ? 'border-[#EBD89B]' : 'border-[var(--color-border)]'
                                    }`}
                                  />
                                </td>
                                {hasAnyBalance && (
                                  <td
                                    className={`py-2.5 px-3 text-right text-xs ${
                                      tx.balance_mismatch
                                        ? 'text-[var(--color-warning-text)] font-bold'
                                        : 'text-[var(--color-text-secondary)]'
                                    }`}
                                  >
                                    {tx.balance != null
                                      ? `₹${Number(tx.balance).toLocaleString('en-IN', {
                                          minimumFractionDigits: 2,
                                          maximumFractionDigits: 2,
                                        })}`
                                      : '—'}
                                  </td>
                                )}
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRow(idx)}
                                    className="text-[var(--color-text-secondary)] hover:text-[var(--color-outflow)] transition-colors"
                                    title="Remove transaction"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </>
            )}

            {/* ================= SUB-TAB B: ASK ABOUT THIS DOCUMENT (WITH PAGE CITATIONS) ================= */}
            {reviewTab === 'qa' && (
              <div className="border border-[var(--color-border)] rounded-2xl bg-[var(--color-bg)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Ask anything about the uploaded document. Answers use code-calculated totals and cite exact page numbers.
                  </p>
                </div>

                {/* Suggested Starter Questions */}
                {qaMessages.length === 0 && (
                  <div className="flex flex-wrap gap-2">
                    {[
                      'What are my top 5 payees by total spending? Cite page numbers.',
                      'Break down my total spending by month and compare against statement totals.',
                      'List all Swiggy or Zomato payments with their page numbers.',
                      'Which transactions need review or have unreadable fields?',
                    ].map((prompt, i) => (
                      <button
                        key={i}
                        type="button"
                        disabled={qaLoading}
                        onClick={() => handleAskQuestion(prompt)}
                        className="px-3 py-1.5 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-sidebar)] border border-[var(--color-border)] text-xs text-[var(--color-text-main)] text-left transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}

                {/* Q&A Transcript */}
                {qaMessages.length > 0 && (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {qaMessages.map((msg, i) => (
                      <div
                        key={i}
                        className={`p-3 rounded-xl text-xs whitespace-pre-wrap leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)] ml-8 font-medium'
                            : 'bg-[var(--color-surface)] text-[var(--color-text-main)] border border-[var(--color-border)] mr-4'
                        }`}
                      >
                        <div>{msg.content}</div>
                        {msg.role === 'assistant' && msg.citations && msg.citations.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-2 pt-2 border-t border-[var(--color-border)]">
                            <span className="text-[10px] font-bold text-[var(--color-text-secondary)]">
                              Cited pages:
                            </span>
                            {msg.citations.map((pg) => (
                              <span
                                key={pg}
                                className="px-2 py-0.5 rounded-md bg-[var(--color-accent-sky)] text-[#4338CA] text-[10px] font-bold"
                              >
                                p. {pg}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                    {qaLoading && (
                      <div className="p-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-xs text-[var(--color-text-secondary)] flex items-center gap-2">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#4338CA]" />
                        <span>Checking extracted rows &amp; page citations...</span>
                      </div>
                    )}
                  </div>
                )}

                {qaError && (
                  <div className="p-2.5 rounded-xl bg-[var(--color-accent-peach)] border border-[#F2BEB0] text-[var(--color-outflow)] text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{qaError}</span>
                  </div>
                )}

                {/* Question Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAskQuestion();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={qaInput}
                    onChange={(e) => setQaInput(e.target.value)}
                    placeholder="Ask a question about this document (e.g. How much did I spend at Blinkit?)..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] focus:border-[var(--color-focus-ring)] text-xs text-[var(--color-text-main)] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!qaInput.trim() || qaLoading}
                    className="px-4 py-2.5 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] text-[var(--color-primary-text)] font-bold text-xs flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Ask</span>
                  </button>
                </form>
              </div>
            )}

            {/* Review Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 tabular-nums">
              <button
                type="button"
                onClick={() => setStage('upload')}
                className="text-xs text-[#4338CA] hover:underline"
              >
                ← Upload additional files
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2.5 rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] text-xs font-bold transition-colors"
                >
                  Cancel
                </button>
                {extractedTransactions.length > 0 && (
                  <button
                    type="button"
                    disabled={selectedIndices.size === 0 || loading}
                    onClick={handleConfirmImport}
                    className="px-6 py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] disabled:opacity-50 text-[var(--color-primary-text)] font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2"
                  >
                    {loading ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    <span>Confirm &amp; Import ({selectedIndices.size} Verified)</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= STAGE 4: SUCCESS ================= */}
        {stage === 'success' && (
          <div className="p-16 text-center space-y-3 tabular-nums">
            <div className="w-16 h-16 rounded-full bg-[var(--color-accent-mint)] border border-[#B2E3CA] text-[var(--color-inflow)] flex items-center justify-center mx-auto shadow-xs">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="text-lg font-bold text-[var(--color-text-main)]">
              Financial Documents Successfully Imported!
            </h4>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Your ledger, balances, budgets, charts, and AI insights have been dynamically recalculated.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
