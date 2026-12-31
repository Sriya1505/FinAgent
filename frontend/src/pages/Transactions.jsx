import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Filter, 
  Trash2, 
  Edit3, 
  Plus, 
  UploadCloud, 
  ArrowDownRight, 
  ArrowUpRight, 
  Sparkles,
  Check,
  X,
  ShieldCheck,
  Calendar,
  SlidersHorizontal,
  ChevronDown,
  RefreshCw,
  Receipt
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../services/api';
import { TransactionDetailModal } from '../components/DashboardModals';
import FinancialTooltip from '../components/FinancialTooltip';

const CATEGORIES = [
  'All',
  'Food & Dining',
  'Shopping',
  'Transportation',
  'Bills & Utilities',
  'Entertainment',
  'Healthcare',
  'Education',
  'Travel',
  'Income',
  'Miscellaneous'
];

export default function Transactions({ onAddTx, onUploadCsv }) {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedType, setSelectedType] = useState('All'); // 'All' | 'expense' | 'income'
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'month' | 'week' | 'today'
  const [sortBy, setSortBy] = useState('date_desc'); // 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc' | 'name_asc'

  // Selected Transaction for Detail / Edit Modal
  const [selectedTx, setSelectedTx] = useState(null);
  const [ruleToast, setRuleToast] = useState(null);

  const handleTransactionUpdated = (res, changedInfo) => {
    loadTransactions();
    if (res?.learned_rule?.merchant || changedInfo) {
      const cat = res?.learned_rule?.category || changedInfo?.category;
      const merch = res?.learned_rule?.merchant || changedInfo?.merchant;
      setRuleToast(`Merchant rule saved: "${merch}" → ${cat} (reused automatically on future imports)`);
      setTimeout(() => setRuleToast(null), 4500);
    }
  };

  const loadTransactions = async () => {
    setLoading(true);
    try {
      const res = await api.getTransactions();
      setTransactions(res.transactions || []);
    } catch (err) {
      console.error('Failed to load transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, []);

  // Safe transactions extraction
  const safeTxs = Array.isArray(transactions) ? transactions : (transactions?.transactions || []);

  // High-performance, real-time multi-field filtering
  const filteredTxs = safeTxs.filter(t => {
    // 1. Search Query filter (checks merchant, description, category, amount, type, date)
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      const desc = String(t.description || '').toLowerCase();
      const cat = String(t.category || '').toLowerCase();
      const type = String(t.type || '').toLowerCase();
      const amt = String(t.amount || '').toLowerCase();
      const date = String(t.date || '').toLowerCase();
      const matches = desc.includes(q) || cat.includes(q) || type.includes(q) || amt.includes(q) || date.includes(q);
      if (!matches) return false;
    }

    // 2. Category filter
    if (selectedCategory && selectedCategory !== 'All') {
      if (String(t.category || '').toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
    }

    // 3. Transaction Type filter ('All' | 'expense' | 'income')
    if (selectedType && selectedType !== 'All') {
      if (String(t.type || '').toLowerCase() !== selectedType.toLowerCase()) {
        return false;
      }
    }

    // 4. Date filter
    if (dateFilter === 'today') {
      const today = new Date().toISOString().split('T')[0];
      if (t.date !== today) return false;
    } else if (dateFilter === 'week') {
      const now = new Date();
      const weekAgo = new Date();
      weekAgo.setDate(now.getDate() - 7);
      if (new Date(t.date) < weekAgo) return false;
    } else if (dateFilter === 'month') {
      const currMonth = new Date().toISOString().slice(0, 7);
      if (!String(t.date || '').startsWith(currMonth)) return false;
    }

    return true;
  });

  // Sorting logic
  const sortedTxs = [...filteredTxs].sort((a, b) => {
    if (sortBy === 'date_desc') return new Date(b.date) - new Date(a.date);
    if (sortBy === 'date_asc') return new Date(a.date) - new Date(b.date);
    if (sortBy === 'amount_desc') return (b.amount || 0) - (a.amount || 0);
    if (sortBy === 'amount_asc') return (a.amount || 0) - (b.amount || 0);
    if (sortBy === 'name_asc') return (a.description || '').localeCompare(b.description || '');
    return 0;
  });

  const totalInflow = sortedTxs.filter(t => t.type === 'income').reduce((sum, t) => sum + (t.amount || 0), 0);
  const totalOutflow = sortedTxs.filter(t => t.type === 'expense').reduce((sum, t) => sum + (t.amount || 0), 0);
  const netImpact = totalInflow - totalOutflow;

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-7 max-w-7xl mx-auto overflow-x-hidden">
      <AnimatePresence>
        {ruleToast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-6 right-6 z-50 bg-[var(--color-accent-mint)] border border-[#B2E3CA] text-[var(--color-inflow)] px-4 py-2.5 rounded-2xl text-xs font-bold shadow-sm flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{ruleToast}</span>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* ================= TELEMETRY STATS BAR ================= */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 tabular-nums text-xs">
        <div 
          onClick={() => setSelectedType(selectedType === 'income' ? 'All' : 'income')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            selectedType === 'income'
              ? 'bg-[var(--color-accent-mint)] border-[#B2E3CA] shadow-xs'
              : 'bg-[var(--color-bg)] border-[#B2E3CA] hover:border-[#B2E3CA]'
          }`}
        >
          <div className="flex items-center justify-between text-[var(--color-text-secondary)] mb-1">
            <span className="uppercase text-[10px] font-bold text-[var(--color-inflow)]">Total Filtered Inflow</span>
            <ArrowDownRight className="w-4 h-4 text-[var(--color-inflow)]" />
          </div>
          <div className="text-2xl font-black text-[var(--color-inflow)] amount-display">
            +₹{totalInflow.toLocaleString('en-IN')}
          </div>
          <span className="text-[10px] text-[var(--color-text-secondary)]">Click to filter only income</span>
        </div>

        <div 
          onClick={() => setSelectedType(selectedType === 'expense' ? 'All' : 'expense')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            selectedType === 'expense'
              ? 'bg-[var(--color-accent-peach)] border-[#F2BEB0] shadow-xs'
              : 'bg-[var(--color-bg)] border-[#F2BEB0] hover:border-[#F2BEB0]'
          }`}
        >
          <div className="flex items-center justify-between text-[var(--color-text-secondary)] mb-1">
            <span className="uppercase text-[10px] font-bold text-[var(--color-outflow)]">Total Filtered Outflow</span>
            <ArrowUpRight className="w-4 h-4 text-[var(--color-outflow)]" />
          </div>
          <div className="text-2xl font-black text-[var(--color-outflow)] amount-display">
            -₹{totalOutflow.toLocaleString('en-IN')}
          </div>
          <span className="text-[10px] text-[var(--color-text-secondary)]">Click to filter only expenses</span>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)]">
          <div className="flex items-center justify-between text-[var(--color-text-secondary)] mb-1">
            <span className="uppercase text-[10px] font-bold text-[#4338CA]">Net Ledger Balance</span>
            <Receipt className="w-4 h-4 text-[#4338CA]" />
          </div>
          <div className={`text-2xl font-black amount-display ${netImpact >= 0 ? 'text-[#4338CA]' : 'text-[var(--color-warning-text)]'}`}>
            ₹{netImpact.toLocaleString('en-IN')}
          </div>
          <span className="text-[10px] text-[var(--color-text-secondary)]">{sortedTxs.length} matching transactions</span>
        </div>
      </div>

      {/* ================= CONTROLS & FILTER BAR ================= */}
      <div className="glass-panel-glow hud-corner p-5 sm:p-6 rounded-3xl border border-[var(--color-border)] space-y-4 bg-[var(--color-surface)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#4338CA] pointer-events-none" />
            <input
              type="text"
              placeholder="Search by merchant, note, amount, category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 text-xs bg-[var(--color-bg)] border border-[var(--color-border)] focus:border-[var(--color-focus-ring)] rounded-2xl text-[var(--color-text-main)] placeholder:text-[var(--color-text-secondary)] outline-none transition-all tabular-nums"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] p-0.5 cursor-pointer transition-colors"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center flex-wrap gap-2 w-full lg:w-auto">
            <button
              onClick={onUploadCsv}
              className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[var(--color-text-secondary)] bg-[var(--color-sidebar)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-main)] rounded-xl transition-all tabular-nums cursor-pointer"
            >
              <UploadCloud className="w-4 h-4 text-[#4338CA]" />
              <span>Upload Documents</span>
            </button>
            <button
              onClick={onAddTx}
              className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-black text-[var(--color-text-main)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] rounded-xl shadow-xs transition-all tabular-nums cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Transaction</span>
            </button>
          </div>
        </div>

        {/* Filter Bar Row: Type / Date Range / Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--color-border)] text-xs tabular-nums">
          
          {/* Type Segmented Controller */}
          <div className="flex items-center gap-1 bg-[var(--color-bg)] p-1 rounded-xl border border-[var(--color-border)]">
            {[
              { id: 'All', label: 'All Types' },
              { id: 'expense', label: 'Expenses' },
              { id: 'income', label: 'Incomes' }
            ].map(t => (
              <button
                key={t.id}
                onClick={() => setSelectedType(t.id)}
                className={`px-3 py-1 rounded-lg transition-all cursor-pointer font-bold ${
                  selectedType === t.id
                    ? 'bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)] shadow-xs'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Date Range Presets */}
          <div className="flex items-center gap-1 bg-[var(--color-bg)] p-1 rounded-xl border border-[var(--color-border)]">
            {[
              { id: 'all', label: 'All Time' },
              { id: 'month', label: 'This Month' },
              { id: 'week', label: 'Last 7 Days' },
              { id: 'today', label: 'Today' }
            ].map(d => (
              <button
                key={d.id}
                onClick={() => setDateFilter(d.id)}
                className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                  dateFilter === d.id
                    ? 'bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)] font-bold'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          {/* Sort By Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-text-secondary)] text-[11px] uppercase">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-1.5 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-xl text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)] tabular-nums text-xs cursor-pointer"
            >
              <option value="date_desc">Date: Newest First</option>
              <option value="date_asc">Date: Oldest First</option>
              <option value="amount_desc">Amount: High to Low</option>
              <option value="amount_asc">Amount: Low to High</option>
              <option value="name_asc">Description: A to Z</option>
            </select>
          </div>
        </div>

        {/* Clickable Quick Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs tabular-nums pt-1">
          <span className="text-[var(--color-text-secondary)] text-[11px] uppercase mr-1 hidden sm:inline">Category:</span>
          {CATEGORIES.map(cat => {
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-xl transition-all whitespace-nowrap cursor-pointer text-[11px] ${
                  isActive
                    ? 'bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)] shadow-xs font-bold'
                    : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] border border-[var(--color-border)]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================= TRANSACTIONS DATA TABLE ================= */}
      <div className="glass-panel hud-corner rounded-3xl border border-[var(--color-border)] overflow-hidden bg-[var(--color-surface)] shadow-2xl">
        <div className="px-6 py-4 border-b border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[var(--color-surface)]">
          <div>
            <h3 className="text-base font-bold text-[var(--color-text-main)] flex items-center gap-2">
              Financial Ledger Records
              <span className="text-[10px] tabular-nums px-2 py-0.5 rounded-full bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)]">
                {sortedTxs.length} Entries
              </span>
            </h3>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Click any transaction row to inspect details, modify category, or delete
            </p>
          </div>
          <span className="text-xs tabular-nums text-[#4338CA] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <FinancialTooltip term="python_verified">Python Math Grounded</FinancialTooltip>
          </span>
        </div>

        {sortedTxs.length > 0 ? (
          <div>
            {/* Mobile Stacked Cards View (< 640px) */}
            <div className="block sm:hidden divide-y divide-[var(--color-border)]">
              {sortedTxs.map((tx) => (
                <div 
                  key={tx.transaction_id || tx.id}
                  onClick={() => setSelectedTx(tx)}
                  className="p-4 hover:bg-[var(--color-accent-sky)] active:bg-[var(--color-accent-sky)] transition-colors cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--color-text-main)] text-sm truncate">{tx.description}</span>
                    <span className={`font-black tabular-nums text-sm shrink-0 ${
                      tx.type === 'income' ? 'text-[var(--color-inflow)]' : 'text-[var(--color-text-main)]'
                    }`}>
                      {tx.type === 'income' ? '+' : '-'}₹{(tx.amount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[var(--color-text-secondary)] tabular-nums">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)] text-[11px]">
                      {tx.category}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase ${
                        tx.type === 'income' 
                          ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA]' 
                          : 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border border-[#F2BEB0]'
                      }`}>
                        {tx.type}
                      </span>
                      <span>{tx.date}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Full Table View (>= 640px) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[var(--color-bg)] text-[var(--color-text-secondary)] text-[11px] uppercase font-bold tracking-wider border-b border-[var(--color-border)] tabular-nums">
                  <tr>
                    <th className="px-6 py-3.5">Date</th>
                    <th className="px-6 py-3.5">Description</th>
                    <th className="px-6 py-3.5">Category</th>
                    <th className="px-6 py-3.5">Type</th>
                    <th className="px-6 py-3.5 text-right">Amount</th>
                    <th className="px-6 py-3.5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {sortedTxs.map((tx) => (
                    <tr 
                      key={tx.transaction_id || tx.id}
                      onClick={() => setSelectedTx(tx)}
                      className="hover:bg-[var(--color-accent-sky)] transition-colors cursor-pointer group"
                    >
                      <td className="px-6 py-3.5 text-xs text-[var(--color-text-secondary)] tabular-nums whitespace-nowrap">
                        {tx.date}
                      </td>
                      <td className="px-6 py-3.5 font-medium text-[var(--color-text-main)] group-hover:text-[var(--color-text-main)] transition-colors">
                        {tx.description}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)]">
                          {tx.category}
                        </span>
                      </td>
                      <td className="px-6 py-3.5">
                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase tabular-nums ${
                          tx.type === 'income' 
                            ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA]' 
                            : 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border border-[#F2BEB0]'
                        }`}>
                          {tx.type}
                        </span>
                      </td>
                      <td className={`px-6 py-3.5 text-right font-black tabular-nums ${
                        tx.type === 'income' ? 'text-[var(--color-inflow)] ' : 'text-[var(--color-text-main)]'
                      }`}>
                        {tx.type === 'income' ? '+' : '-'}₹{(tx.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-6 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => setSelectedTx(tx)}
                          className="px-2.5 py-1 text-[11px] tabular-nums rounded-lg bg-[var(--color-accent-sky)] hover:bg-[#C4E4FF] text-[#4338CA] border border-[var(--color-border)] cursor-pointer min-h-[32px]"
                          title="Edit transaction"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="p-16 text-center space-y-3 tabular-nums">
            <Receipt className="w-10 h-10 text-[#4338CA] mx-auto" />
            <p className="text-[var(--color-text-main)] text-base font-bold">No transactions found</p>
            <p className="text-xs text-[var(--color-text-secondary)] max-w-md mx-auto font-sans">
              No ledger entries match the current filter criteria ({selectedCategory}, {selectedType}, {dateFilter}). Try adjusting your filters or record a new transaction.
            </p>
            <div className="pt-2 flex justify-center gap-2">
              <button
                onClick={() => {
                  setSelectedCategory('All');
                  setSelectedType('All');
                  setDateFilter('all');
                  setSearch('');
                }}
                className="px-3.5 py-2 text-xs font-bold text-[#4338CA] bg-[var(--color-accent-sky)] border border-[var(--color-border)] rounded-xl hover:bg-[#C4E4FF] cursor-pointer tabular-nums"
              >
                Reset Filters
              </button>
              <button
                onClick={onAddTx}
                className="px-4 py-2 text-xs font-black text-[var(--color-text-main)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] rounded-xl shadow-md cursor-pointer tabular-nums"
              >
                + Add Transaction
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ================= INTERACTIVE DETAIL & EDIT MODAL ================= */}
      {selectedTx && (
        <TransactionDetailModal
          transaction={selectedTx}
          onClose={() => setSelectedTx(null)}
          onUpdated={handleTransactionUpdated}
          onDeleted={loadTransactions}
          apiInstance={api}
        />
      )}
    </div>
  );
}
