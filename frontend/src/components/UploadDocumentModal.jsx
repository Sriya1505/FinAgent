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
  ArrowRight, 
  SlidersHorizontal,
  Info,
  Calendar,
  Layers,
  Camera,
  Plus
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
  'Miscellaneous'
];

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

  // Ephemeral in-memory password prompt for locked PDFs (NEVER persisted anywhere)
  const [lockedFilePrompt, setLockedFilePrompt] = useState(null);
  const [pdfPassword, setPdfPassword] = useState('');
  const [chunkProgress, setChunkProgress] = useState(null);

  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setStage('upload');
    setStagedFiles([]);
    setExtractedData(null);
    setExtractedTransactions([]);
    setSelectedIndices(new Set());
    setLockedFilePrompt(null);
    setPdfPassword('');
    setChunkProgress(null);
    setError(null);
    setLoading(false);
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
    
    // Validate size (< 25MB each)
    for (let f of newFiles) {
      if (f.size > 25 * 1024 * 1024) {
        setError(`File '${f.name}' exceeds the 25MB size limit.`);
        return;
      }
    }

    setStagedFiles(prev => {
      const existingNames = new Set(prev.map(p => p.name));
      const filtered = newFiles.filter(f => !existingNames.has(f.name));
      return [...prev, ...filtered];
    });
  };

  const removeFile = (idx) => {
    setStagedFiles(prev => prev.filter((_, i) => i !== idx));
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

  // STEP 1: Process and Extract Documents with Server-Side Gemini PDF Extractor & Parsers
  const handleProcessDocuments = async (overridePassword = null) => {
    if (stagedFiles.length === 0) {
      setError('Please select at least one financial document or spreadsheet to upload.');
      return;
    }

    const activePassword = typeof overridePassword === 'string' ? overridePassword : (pdfPassword || null);

    setLoading(true);
    setStage('processing');
    setError(null);
    setChunkProgress(null);

    try {
      const res = await api.parseFinancialDocuments(stagedFiles, {
        password: activePassword,
        onProgress: (info) => setChunkProgress(info),
      });
      setLockedFilePrompt(null);
      setExtractedData(res);
      const txs = res.transactions || [];
      setExtractedTransactions(txs);
      
      // Auto-select all non-duplicate transactions by default
      const initialSelected = new Set();
      txs.forEach((t, i) => {
        if (!t.is_duplicate) initialSelected.add(i);
      });
      // If all are flagged as duplicates, select all anyway so user can override
      if (initialSelected.size === 0 && txs.length > 0) {
        txs.forEach((_, i) => initialSelected.add(i));
      }
      setSelectedIndices(initialSelected);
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
        setError(err.message || 'Failed to extract transactions from the provided documents.');
      }
      setStage('upload');
    } finally {
      // Never retain PDF password in memory after request completes
      setPdfPassword('');
      setChunkProgress(null);
      setLoading(false);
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
    setExtractedTransactions(prev => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: value };
      return copy;
    });
  };

  const handleDeleteRow = (idx) => {
    setExtractedTransactions(prev => prev.filter((_, i) => i !== idx));
    const next = new Set();
    selectedIndices.forEach(i => {
      if (i < idx) next.add(i);
      else if (i > idx) next.add(i - 1);
    });
    setSelectedIndices(next);
  };

  const handleAddManualRow = () => {
    const newTx = {
      date: new Date().toISOString().split('T')[0],
      description: 'Transaction',
      category: 'Miscellaneous',
      type: 'expense',
      amount: 100,
      is_duplicate: false
    };
    setExtractedTransactions(prev => {
      const nextList = [...prev, newTx];
      setSelectedIndices(sel => new Set([...sel, nextList.length - 1]));
      return nextList;
    });
  };

  const handleLoadSampleStatement = () => {
    const today = new Date().toISOString().split('T')[0];
    const samples = [
      { date: today, description: 'Monthly Salary Direct Credit', category: 'Income', type: 'income', amount: 75000, is_duplicate: false },
      { date: today, description: 'Swiggy Delivery Order', category: 'Food & Dining', type: 'expense', amount: 480, is_duplicate: false },
      { date: today, description: 'Uber Ride Bangalore', category: 'Transportation', type: 'expense', amount: 320, is_duplicate: false },
      { date: today, description: 'Rent Payment to Landlord', category: 'Bills & Utilities', type: 'expense', amount: 20000, is_duplicate: false }
    ];
    setExtractedTransactions(samples);
    setSelectedIndices(new Set(samples.map((_, i) => i)));
  };

  // STEP 2: Confirm and Import Verified Transactions into Ledger
  const handleConfirmImport = async () => {
    const selectedRows = extractedTransactions.filter((_, i) => selectedIndices.has(i));
    if (selectedRows.length === 0) {
      setError('Please select at least one transaction to import.');
      return;
    }

    // Ensure no selected row still has unreadable/null required fields before saving
    const incompleteIdx = selectedRows.findIndex(
      (t) =>
        !t.date ||
        t.amount === null ||
        t.amount === undefined ||
        Number(t.amount) <= 0 ||
        !t.type
    );
    if (incompleteIdx !== -1) {
      setError(
        `Selected row #${incompleteIdx + 1} has unreadable/missing Date, Type, or Amount. Please fill it in or uncheck it before importing.`
      );
      return;
    }

    const toImport = selectedRows.map((t) => {
      const rawType = String(t.type || '').toLowerCase();
      return {
        date: t.date,
        description: (t.description || '').trim() || 'Transaction',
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
      setError(err.message || 'Failed to import verified transactions.');
    } finally {
      setLoading(false);
    }
  };

  // Summary calculation for selected items
  const safeExtracted = Array.isArray(extractedTransactions) ? extractedTransactions : [];
  const selectedTxs = safeExtracted.filter((_, i) => selectedIndices.has(i));
  const isCreditType = (t) => t.type === 'credit' || t.type === 'income';
  const isDebitType = (t) => t.type === 'debit' || t.type === 'expense';
  const selectedInflow = selectedTxs.filter(isCreditType).reduce((acc, t) => acc + Number(t.amount || 0), 0);
  const selectedOutflow = selectedTxs.filter(isDebitType).reduce((acc, t) => acc + Number(t.amount || 0), 0);
  const balanceMismatchCount = safeExtracted.filter((t) => t.balance_mismatch).length;
  const hasAnyBalance = safeExtracted.some((t) => t.balance !== null && t.balance !== undefined);
  const hasAnyPage = safeExtracted.some((t) => t.page !== null && t.page !== undefined);

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      {/* Modal Container */}
      <div className={`bg-[var(--color-surface)] rounded-t-3xl sm:rounded-3xl w-full border border-[var(--color-border)] shadow-xs overflow-hidden relative hud-corner transition-all duration-300 max-h-[92dvh] sm:max-h-[90vh] flex flex-col ${
        stage === 'review' ? 'max-w-5xl' : 'max-w-2xl'
      }`}>
        {/* Top Glow Accent Bar */}
        <div className="h-1.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] shadow-xs"></div>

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
                  AI OCR & PARSER
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums mt-0.5">
                Bank statements, receipts, invoices, spreadsheets, Word documents, & structured exports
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
          <div className="mx-6 mt-4 p-3.5 rounded-xl bg-[var(--color-accent-peach)] border border-[#F2BEB0] text-[var(--color-outflow)] text-xs flex items-center gap-2.5 animate-in fade-in duration-200">
            <AlertCircle className="w-4 h-4 shrink-0 text-[var(--color-outflow)]" />
            <span className="font-medium">{error}</span>
          </div>
        )}

        {/* ================= STAGE 1: UPLOAD & STAGE ================= */}
        {stage === 'upload' && (
          <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
            {/* Drag & Drop Area */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`p-8 border-2 border-dashed rounded-3xl text-center cursor-pointer transition-all relative overflow-hidden group ${
                isDragging 
                  ? 'border-[var(--color-border)] bg-[var(--color-accent-sky)] shadow-xs' 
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
                    Drag and drop your financial files here, or <span className="text-[#4338CA] underline decoration-cyan-400/50">Browse Files</span>
                  </h4>
                  <p className="text-xs text-[var(--color-text-secondary)] tabular-nums mt-1">
                    Upload multiple files simultaneously · Photos from mobile supported
                  </p>
                </div>
              </div>
            </div>

            {/* Supported Formats Pill Grid */}
            <div className="p-4 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#4338CA] tabular-nums">
                <Sparkles className="w-3.5 h-3.5 text-[#4338CA]" />
                <span>Supported Multi-Format Financial Inputs:</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
                <div className="p-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
                  <span className="text-[#4338CA] font-bold block">Images & Photos</span>
                  <span className="text-[var(--color-text-secondary)] text-[10px]">JPG, PNG, WEBP, HEIC, BMP, TIFF</span>
                </div>
                <div className="p-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
                  <span className="text-[#4338CA] font-bold block">Documents</span>
                  <span className="text-[var(--color-text-secondary)] text-[10px]">PDF, DOCX, DOC, TXT, RTF</span>
                </div>
                <div className="p-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
                  <span className="text-[var(--color-inflow)] font-bold block">Spreadsheets</span>
                  <span className="text-[var(--color-text-secondary)] text-[10px]">CSV, XLSX, XLS, XLSM, ODS</span>
                </div>
                <div className="p-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
                  <span className="text-[var(--color-warning-text)] font-bold block">Structured Data</span>
                  <span className="text-[var(--color-text-secondary)] text-[10px]">JSON, OFX/QFX, XML</span>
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

            {/* Locked PDF Password Prompt (in-memory only, never stored) */}
            {lockedFilePrompt && (
              <div className="p-4 rounded-2xl bg-[var(--color-accent-butter)] border border-[#EBD89B] space-y-3 tabular-nums">
                <div className="flex items-start gap-2.5 text-xs text-[var(--color-warning-text)]">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[var(--color-warning-text)] mt-0.5" />
                  <div>
                    <p className="font-bold text-[var(--color-text-main)]">Password Required for {lockedFilePrompt.filename}</p>
                    <p className="text-[11px] text-[var(--color-warning-text)] mt-0.5">
                      Enter the PDF password to unlock and extract it. Your password is used once in memory and is never stored.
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
                    className="flex-1 bg-[var(--color-bg)] border border-[#EBD89B] focus:border-[var(--color-focus-ring)] text-[var(--color-text-main)] placeholder-[var(--color-text-secondary)]/70 text-xs rounded-xl px-3.5 py-2.5 outline-none"
                  />
                  <button
                    type="button"
                    disabled={!pdfPassword || loading}
                    onClick={() => handleProcessDocuments(pdfPassword)}
                    className="px-4 py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] hover:opacity-95 disabled:opacity-50 text-[var(--color-text-main)] font-extrabold text-xs rounded-xl transition-all shrink-0"
                  >
                    Unlock & Extract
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
                className="px-6 py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] hover:opacity-95 disabled:opacity-50 text-[var(--color-text-main)] font-extrabold text-xs tabular-nums rounded-xl shadow-xs transition-all flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Analyze & Extract Transactions</span>
              </button>
            </div>
          </div>
        )}

        {/* ================= STAGE 2: PROCESSING / SCANNING ================= */}
        {stage === 'processing' && (
          <div className="p-16 text-center space-y-4">
            <div className="relative w-16 h-16 mx-auto">
              <div className="w-16 h-16 rounded-full border-2 border-[var(--color-border)] border-t-cyan-400 animate-spin"></div>
              <div className="absolute inset-0 rounded-full blur-lg bg-[var(--color-accent-sky)]"></div>
            </div>
            <div className="space-y-1.5 tabular-nums">
              <h4 className="text-base font-extrabold text-[var(--color-text-main)] ">
                AI Financial Document Processing in Progress...
              </h4>
              <p className="text-xs text-[var(--color-text-secondary)]">
                {chunkProgress && chunkProgress.totalChunks > 1
                  ? `Extracting ${chunkProgress.filename} — chunk ${chunkProgress.currentChunk}/${chunkProgress.totalChunks} (pages ${chunkProgress.startPage}-${chunkProgress.endPage} of ${chunkProgress.totalPages})`
                  : 'Sending PDF directly to Gemini for structured extraction & running balance verification'}
              </p>
              <p className="text-[11px] text-[#4338CA]">
                Checking every page (digital & scanned) and auditing balances
              </p>
            </div>
          </div>
        )}

        {/* ================= STAGE 3: REVIEW & TWO-STEP VERIFICATION ================= */}
        {stage === 'review' && (
          <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
            {/* Extraction Telemetry Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
              <div className="p-3.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
                <span className="text-[10px] uppercase font-bold text-[var(--color-text-secondary)] block">Total Detected</span>
                <span className="text-xl font-black text-[var(--color-text-main)] ">
                  {extractedTransactions.length} <span className="text-xs font-normal text-[var(--color-text-secondary)]">records</span>
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
                <span className="text-[10px] uppercase font-bold text-[var(--color-inflow)] block">Selected Inflow</span>
                <span className="text-xl font-black text-[var(--color-inflow)] amount-display">
                  +₹{Number(selectedInflow || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
                <span className="text-[10px] uppercase font-bold text-[var(--color-outflow)] block">Selected Outflow</span>
                <span className="text-xl font-black text-[var(--color-outflow)] amount-display">
                  -₹{Number(selectedOutflow || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
                <span className="text-[10px] uppercase font-bold text-[#4338CA] block">Net Balance Shift</span>
                <span className={`text-xl font-black amount-display ${(Number(selectedInflow || 0) >= Number(selectedOutflow || 0)) ? 'text-[var(--color-inflow)]' : 'text-[var(--color-outflow)]'}`}>
                  {(Number(selectedInflow || 0) >= Number(selectedOutflow || 0)) ? '+' : '-'}₹{Math.abs(Number(selectedInflow || 0) - Number(selectedOutflow || 0)).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Empty State Banner when 0 records found */}
            {extractedTransactions.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] text-center space-y-4 tabular-nums shadow-xs">
                <div className="w-14 h-14 rounded-2xl bg-[var(--color-accent-butter)] border border-[#EBD89B] text-[var(--color-warning-text)] flex items-center justify-center mx-auto shadow-xs">
                  <AlertCircle className="w-7 h-7" />
                </div>
                <div className="space-y-1.5 max-w-xl mx-auto">
                  <h4 className="text-[var(--color-text-main)] font-extrabold text-base">
                    0 Financial Transactions Detected in Document
                  </h4>
                  <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                    The uploaded document does not contain structured financial records (date + transaction amount). If this is a general document, webpage printout, login screen, or unformatted text, our AI parser safely found 0 ledger rows.
                  </p>
                  <p className="text-[11px] text-[#4338CA]">
                    You can add transaction rows manually, test with our verified sample statement, or upload a bank statement PDF/CSV.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
                  <button
                    type="button"
                    onClick={handleAddManualRow}
                    className="px-5 py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] hover:opacity-95 text-[var(--color-text-main)] font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Add Transaction Row</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSampleStatement}
                    className="px-5 py-2.5 bg-[var(--color-bg)] hover:bg-[var(--color-sidebar)] text-[#4338CA] border border-[var(--color-border)] font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2"
                  >
                    <Sparkles className="w-4 h-4 text-[#4338CA]" />
                    <span>Load Sample Statement</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStage('upload')}
                    className="px-4 py-2.5 bg-transparent hover:bg-[var(--color-sidebar)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] font-bold text-xs rounded-xl transition-all"
                  >
                    ← Upload Different File
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Verification Notice */}
                <div className="p-3 rounded-xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] flex flex-wrap items-center justify-between gap-2 text-xs text-[#4338CA] tabular-nums">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#4338CA] shrink-0" />
                    <span>Review extracted data. You can edit dates, descriptions, categories, or deselect duplicates before importing.</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={handleAddManualRow}
                      className="px-2.5 py-1 bg-[var(--color-accent-sky)] hover:bg-[#C4E4FF] text-[#4338CA] border border-[var(--color-border)] rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#4338CA]" />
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

                {/* Balance Mismatch Warning Banner */}
                {balanceMismatchCount > 0 && (
                  <div className="p-3 rounded-xl bg-[var(--color-accent-butter)] border border-[#EBD89B] flex items-center gap-2.5 text-xs text-[var(--color-warning-text)] tabular-nums">
                    <AlertCircle className="w-4 h-4 text-[var(--color-warning-text)] shrink-0" />
                    <span>
                      {balanceMismatchCount} row(s) flagged with running-balance mismatch (previous balance + credit − debit ≠ current balance). Please review highlighted rows before importing.
                    </span>
                  </div>
                )}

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
                            className="w-3.5 h-3.5 rounded border-[var(--color-border)] bg-[var(--color-bg)] text-[#4338CA] cursor-pointer accent-[#6D5FD8]"
                          />
                        </th>
                        {hasAnyPage && <th className="py-2.5 px-2 w-12">Pg</th>}
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Merchant / Description</th>
                        <th className="py-2.5 px-3">Category (ML)</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                        {hasAnyBalance && <th className="py-2.5 px-3 text-right">Balance (₹)</th>}
                        <th className="py-2.5 px-3 w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] bg-[var(--color-surface)]">
                      {extractedTransactions.map((tx, idx) => {
                        const isSelected = selectedIndices.has(idx);
                        const isCredit = tx.type === 'credit' || tx.type === 'income';
                        const isDebit = tx.type === 'debit' || tx.type === 'expense';
                        const typeLabel = tx.type || 'null';
                        const nextToggleType = tx.type === 'credit'
                          ? 'debit'
                          : tx.type === 'debit'
                          ? 'credit'
                          : tx.type === 'income'
                          ? 'expense'
                          : 'credit';
                        return (
                          <tr 
                            key={idx}
                            className={`transition-colors ${
                              tx.balance_mismatch
                                ? 'bg-[var(--color-accent-butter)] hover:bg-[var(--color-accent-butter)]'
                                : isSelected
                                ? 'hover:bg-[var(--color-accent-sky)]'
                                : 'opacity-40 hover:opacity-60 bg-[var(--color-bg)]'
                            }`}
                          >
                            <td className="py-2.5 px-3">
                              <input 
                                type="checkbox" 
                                checked={isSelected}
                                onChange={() => toggleSelect(idx)}
                                className="w-3.5 h-3.5 rounded border-[var(--color-border)] bg-[var(--color-bg)] text-[#4338CA] cursor-pointer accent-[#6D5FD8]"
                              />
                            </td>
                            {hasAnyPage && (
                              <td className="py-2.5 px-2 text-[10px] text-[var(--color-text-secondary)]">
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
                                <span className="text-[9px] text-[var(--color-warning-text)] block mt-0.5">Unreadable (null)</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="text"
                                value={tx.description ?? ''}
                                placeholder="Unreadable (null)"
                                onChange={(e) => handleUpdateTx(idx, 'description', e.target.value || null)}
                                className={`w-full bg-transparent border rounded px-1.5 py-0.5 text-xs text-[var(--color-text-main)] focus:outline-none focus:border-[var(--color-focus-ring)] ${
                                  !tx.description ? 'border-[#EBD89B] placeholder-amber-300/70' : 'border-[var(--color-border)]'
                                }`}
                              />
                              {tx.balance_mismatch && (
                                <span className="text-[10px] text-[var(--color-warning-text)] block mt-0.5" title={tx.balance_note}>
                                  ⚠️ {tx.balance_note || 'Running balance mismatch'}
                                </span>
                              )}
                              {tx.is_duplicate && (
                                <span className="text-[10px] text-[var(--color-warning-text)] block mt-0.5" title={tx.duplicate_reason}>
                                  ⚠️ {tx.duplicate_reason || 'Potential duplicate'}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <select
                                value={tx.category || ''}
                                onChange={(e) => handleUpdateTx(idx, 'category', e.target.value || null)}
                                className="bg-[var(--color-bg)] border border-[var(--color-border)] rounded px-2 py-0.5 text-xs text-[#4338CA] focus:outline-none focus:border-[var(--color-focus-ring)]"
                              >
                                {!tx.category && <option value="" className="bg-[var(--color-bg)] text-[var(--color-warning-text)]">Unreadable (null)</option>}
                                {CATEGORIES.map(c => (
                                  <option key={c} value={c} className="bg-[var(--color-bg)] text-[var(--color-text-main)]">{c}</option>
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
                            <td className="py-2.5 px-3 text-right">
                              <input
                                type="number"
                                step="0.01"
                                value={tx.amount ?? ''}
                                placeholder="null"
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  handleUpdateTx(idx, 'amount', raw === '' ? null : (parseFloat(raw) || 0));
                                }}
                                className={`w-24 bg-transparent border rounded px-1.5 py-0.5 text-xs text-right font-bold text-[var(--color-text-main)] focus:outline-none focus:border-[var(--color-focus-ring)] ${
                                  tx.amount == null ? 'border-[#EBD89B] placeholder-amber-300/70' : 'border-[var(--color-border)]'
                                }`}
                              />
                            </td>
                            {hasAnyBalance && (
                              <td className={`py-2.5 px-3 text-right text-xs ${tx.balance_mismatch ? 'text-[var(--color-warning-text)] font-bold' : 'text-[var(--color-text-secondary)]'}`}>
                                {tx.balance != null ? `₹${Number(tx.balance).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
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
                    className="px-6 py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] hover:opacity-95 disabled:opacity-50 text-[var(--color-text-main)] font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2"
                  >
                    {loading ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    <span>Confirm & Import ({selectedIndices.size} Verified)</span>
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
            <h4 className="text-lg font-bold text-[var(--color-text-main)]">Financial Documents Successfully Imported!</h4>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Your ledger, balances, budgets, charts, and AI insights have been dynamically recalculated.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
