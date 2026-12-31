import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  Wallet, 
  ArrowDownRight, 
  ArrowUpRight, 
  PiggyBank, 
  Receipt, 
  Layers, 
  TrendingUp, 
  Calendar, 
  Sparkles, 
  ShieldCheck, 
  Trash2, 
  Edit3, 
  Check, 
  AlertTriangle 
} from 'lucide-react';

/**
 * Balance Breakdown & History Modal
 */
export function BalanceHistoryModal({ data, onClose, onNavigate }) {
  if (!data) return null;
  const balance = data.current_balance || 0;
  const income = data.monthly_income || 0;
  const expense = data.monthly_expense || 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-6 border border-[var(--color-border)] space-y-5 bg-[var(--color-surface)] shadow-2xl relative max-h-[92dvh] sm:max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] flex items-center justify-center text-[#4338CA]">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[var(--color-text-main)]">Current Balance Telemetry</h3>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">Python-verified lifetime net funds</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] space-y-2 text-center">
          <span className="text-[11px] tabular-nums uppercase text-[var(--color-text-secondary)] tracking-wider">
            Verified Liquid Balance
          </span>
          <div className="text-4xl font-black text-[var(--color-text-main)] amount-display">
            ₹{Number(balance || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-xs text-[var(--color-inflow)] tabular-nums flex items-center justify-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Deterministic Python Calculation
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 tabular-nums text-xs">
          <div className="p-3.5 rounded-xl bg-[var(--color-bg)] border border-[#B2E3CA] space-y-1">
            <span className="text-[var(--color-text-secondary)] text-[10px] uppercase block font-semibold">Monthly Inflow</span>
            <span className="text-lg font-extrabold text-[var(--color-inflow)]">+₹{Number(income || 0).toLocaleString('en-IN')}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--color-bg)] border border-[#F2BEB0] space-y-1">
            <span className="text-[var(--color-text-secondary)] text-[10px] uppercase block font-semibold">Monthly Outflow</span>
            <span className="text-lg font-extrabold text-[var(--color-outflow)]">-₹{Number(expense || 0).toLocaleString('en-IN')}</span>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--color-card-lavender)] border border-[var(--color-border)] flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center justify-center text-[#5243A8] shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <p className="text-xs text-[#5243A8] leading-snug">
            {balance >= 0 
              ? "Your net cash position is positive! Keeping positive lifetime equity builds compound wealth."
              : "Warning: Your recorded expenses currently exceed income. Adjust monthly budgets to restore surplus."}
          </p>
        </div>

        <div className="pt-2 flex justify-end gap-2">
          <button
            onClick={() => {
              onClose();
              if (onNavigate) onNavigate('transactions');
            }}
            className="px-4 py-2 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] text-[var(--color-text-main)] font-bold text-xs rounded-xl tabular-nums cursor-pointer"
          >
            Inspect Ledger History →
          </button>
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Monthly Inflow / Income Transactions Modal
 */
export function InflowDetailsModal({ transactions = [], onClose, onNavigate }) {
  const safeTxs = Array.isArray(transactions) ? transactions : (transactions?.transactions || []);
  const incomeTxs = safeTxs.filter(t => t.type === 'income');
  const totalIncome = incomeTxs.reduce((sum, t) => sum + (t.amount || 0), 0);

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-6 border border-[#B2E3CA] space-y-4 bg-[var(--color-surface)] shadow-2xl relative max-h-[92dvh] sm:max-h-[85vh] flex flex-col"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#B2E3CA] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-accent-mint)] border border-[#B2E3CA] flex items-center justify-center text-[var(--color-inflow)]">
              <ArrowDownRight className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[var(--color-text-main)]">Monthly Inflow Breakdown</h3>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                Total Credited: <strong className="text-[var(--color-inflow)]">+₹{Number(totalIncome || 0).toLocaleString('en-IN')}</strong> ({incomeTxs.length} items)
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {incomeTxs.length > 0 ? (
            incomeTxs.map((tx) => (
              <div 
                key={tx.transaction_id || tx.id}
                className="p-3.5 rounded-2xl bg-[var(--color-bg)] border border-[#B2E3CA] flex items-center justify-between text-xs tabular-nums"
              >
                <div>
                  <p className="font-bold text-[var(--color-text-main)] text-[13px]">{tx.description}</p>
                  <span className="text-[10px] text-[var(--color-text-secondary)]">{tx.date} · {tx.category}</span>
                </div>
                <span className="text-sm font-black text-[var(--color-inflow)]">
                  +₹{(tx.amount || 0).toLocaleString('en-IN')}
                </span>
              </div>
            ))
          ) : (
            <div className="p-10 text-center text-xs text-[var(--color-text-secondary)] tabular-nums space-y-2">
              <p>No income records logged for this period.</p>
              <p className="text-[11px] text-[var(--color-text-secondary)]">Log salary or deposits with "+ Add Transaction".</p>
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-[#B2E3CA] flex justify-between items-center shrink-0">
          <span className="text-[11px] tabular-nums text-[var(--color-text-secondary)]">Income Stream Intelligence</span>
          <button
            onClick={() => {
              onClose();
              if (onNavigate) onNavigate('transactions');
            }}
            className="px-4 py-2 bg-[var(--color-accent-mint)] border border-[#B2E3CA] text-[var(--color-inflow)] hover:text-[var(--color-text-main)] rounded-xl text-xs tabular-nums font-bold"
          >
            Manage Transactions →
          </button>
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Monthly Outflow / Expenses Details Modal
 */
export function OutflowDetailsModal({ transactions = [], categories = [], onClose, onNavigate }) {
  const safeTxs = Array.isArray(transactions) ? transactions : (transactions?.transactions || []);
  const expenseTxs = safeTxs.filter(t => t.type === 'expense');
  const totalExpense = expenseTxs.reduce((sum, t) => sum + (t.amount || 0), 0);

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-6 border border-[#F2BEB0] space-y-4 bg-[var(--color-surface)] shadow-2xl relative max-h-[92dvh] sm:max-h-[85vh] flex flex-col"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#F2BEB0] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-accent-peach)] border border-[#F2BEB0] flex items-center justify-center text-[var(--color-outflow)]">
              <ArrowUpRight className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[var(--color-text-main)]">Monthly Outflow Breakdown</h3>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                Total Expenses: <strong className="text-[var(--color-outflow)]">-₹{Number(totalExpense || 0).toLocaleString('en-IN')}</strong> ({expenseTxs.length} items)
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {expenseTxs.length > 0 ? (
            expenseTxs.map((tx) => (
              <div 
                key={tx.transaction_id || tx.id}
                className="p-3.5 rounded-2xl bg-[var(--color-bg)] border border-[#F2BEB0] flex items-center justify-between text-xs tabular-nums"
              >
                <div>
                  <p className="font-bold text-[var(--color-text-main)] text-[13px]">{tx.description}</p>
                  <span className="text-[10px] text-[var(--color-text-secondary)]">{tx.date} · {tx.category}</span>
                </div>
                <span className="text-sm font-black text-[var(--color-outflow)]">
                  -₹{(tx.amount || 0).toLocaleString('en-IN')}
                </span>
              </div>
            ))
          ) : (
            <div className="p-10 text-center text-xs text-[var(--color-text-secondary)] tabular-nums space-y-2">
              <p>No expenses recorded yet.</p>
              <p className="text-[11px] text-[var(--color-text-secondary)]">Expenses logged will automatically populate category ratios.</p>
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-[#F2BEB0] flex justify-between items-center shrink-0">
          <span className="text-[11px] tabular-nums text-[var(--color-text-secondary)]">Categorized via ML NLP Classifier</span>
          <button
            onClick={() => {
              onClose();
              if (onNavigate) onNavigate('budgets');
            }}
            className="px-4 py-2 bg-[var(--color-accent-peach)] border border-[#F2BEB0] text-[var(--color-outflow)] hover:text-[var(--color-text-main)] rounded-xl text-xs tabular-nums font-bold"
          >
            Review Category Budgets →
          </button>
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Monthly Savings & Feasibility Breakdown Modal
 */
export function SavingsBreakdownModal({ data, onClose, onNavigate }) {
  if (!data) return null;
  const savings = data.monthly_savings || 0;
  const rate = data.savings_rate_pct || 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-6 border border-[var(--color-border)] space-y-5 bg-[var(--color-surface)] shadow-2xl relative max-h-[92dvh] sm:max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] flex items-center justify-center text-[#4338CA]">
              <PiggyBank className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[var(--color-text-main)]">Monthly Savings Trajectory</h3>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">Net surplus retained from income</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] space-y-2 text-center">
          <span className="text-[11px] tabular-nums uppercase text-[var(--color-text-secondary)] tracking-wider">
            Current Month Net Savings
          </span>
          <div className="text-4xl font-black text-[#4338CA] amount-display">
            ₹{Number(savings || 0).toLocaleString('en-IN')}
          </div>
          <div className="flex items-center justify-center gap-2 text-xs tabular-nums">
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--color-accent-sky)] text-[#4338CA] font-bold border border-[var(--color-border)]">
              {rate}% Savings Rate
            </span>
            <span className="text-[var(--color-text-secondary)]">Benchmark: 20%+</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--color-card-lavender)] border border-[var(--color-border)] flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center justify-center text-[#5243A8] shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <p className="text-xs text-[#5243A8] leading-snug">
            {rate >= 20 
              ? "You are exceeding the recommended 20% savings threshold."
              : rate > 0 
              ? "You have a positive savings cushion. Trimming non-essential discretionary categories will boost your rate above 20%."
              : "No net savings this month yet. Check your Zero-Based Budget and What-If simulator in AI Insights to plan your surplus."}
          </p>
        </div>

        <div className="pt-2 flex justify-end gap-2">
          <button
            onClick={() => {
              onClose();
              if (onNavigate) onNavigate('savings');
            }}
            className="px-4 py-2 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] text-[var(--color-text-main)] font-bold text-xs rounded-xl tabular-nums cursor-pointer"
          >
            Manage Savings Goals →
          </button>
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Monthly Cashflow Bar Inspector Modal (When clicking a month in the Cashflow chart)
 */
export function MonthCashflowDetailsModal({ monthData, onClose }) {
  if (!monthData) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-3xl max-w-md w-full p-6 border border-[var(--color-border)] space-y-4 bg-[var(--color-surface)] shadow-2xl relative max-h-[92dvh] sm:max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-2 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#4338CA]" />
            <h3 className="text-base font-bold text-[var(--color-text-main)]">Month {monthData.month} Deep Dive</h3>
          </div>
          <button onClick={onClose} className="p-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 tabular-nums text-xs">
          <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[#B2E3CA] flex justify-between items-center">
            <span className="text-[var(--color-text-secondary)]">Total Inflow (Income):</span>
            <span className="font-bold text-[var(--color-inflow)]">+₹{(monthData.income || 0).toLocaleString('en-IN')}</span>
          </div>

          <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[#F2BEB0] flex justify-between items-center">
            <span className="text-[var(--color-text-secondary)]">Total Outflow (Expense):</span>
            <span className="font-bold text-[var(--color-outflow)]">-₹{(monthData.expense || 0).toLocaleString('en-IN')}</span>
          </div>

          <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] flex justify-between items-center">
            <span className="text-[var(--color-text-secondary)] font-bold">Net Monthly Savings:</span>
            <span className={`text-sm font-black ${monthData.savings >= 0 ? 'text-[var(--color-inflow)]' : 'text-[var(--color-outflow)]'}`}>
              ₹{(monthData.savings || 0).toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-[var(--color-sidebar)] hover:bg-[var(--color-sidebar)] text-[var(--color-text-main)] rounded-xl text-xs tabular-nums font-bold"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Interactive Single Transaction Details & Live Edit Modal
 */
export function TransactionDetailModal({ 
  transaction, 
  onClose, 
  onUpdated, 
  onDeleted,
  apiInstance 
}) {
  if (!transaction) return null;

  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({
    description: transaction.description || '',
    amount: transaction.amount || 0,
    category: transaction.category || 'Miscellaneous',
    date: transaction.date || '',
    type: transaction.type || 'expense'
  });
  const [loading, setLoading] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      let res = null;
      if (apiInstance && apiInstance.updateTransaction) {
        res = await apiInstance.updateTransaction(transaction.transaction_id, {
          description: form.description.trim(),
          amount: parseFloat(form.amount),
          category: form.category,
          date: form.date,
          type: form.type
        });
      }
      if (onUpdated) onUpdated(res, form.category !== transaction.category ? { merchant: form.description.trim(), category: form.category } : null);
      onClose();
    } catch (err) {
      alert(err.message || 'Failed to update transaction');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (window.confirm('Delete this transaction from your private ledger?')) {
      setLoading(true);
      try {
        if (apiInstance && apiInstance.deleteTransaction) {
          await apiInstance.deleteTransaction(transaction.transaction_id);
        }
        if (onDeleted) onDeleted();
        onClose();
      } catch (err) {
        alert(err.message || 'Failed to delete transaction');
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-3xl max-w-md w-full p-6 border border-[var(--color-border)] space-y-4 bg-[var(--color-surface)] shadow-2xl relative max-h-[92dvh] sm:max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-[#4338CA]" />
            <h3 className="text-base font-bold text-[var(--color-text-main)]">
              {isEditing ? 'Edit Transaction' : 'Transaction Details'}
            </h3>
          </div>
          <button onClick={onClose} className="p-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isEditing ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] space-y-2">
              <div className="flex justify-between items-center text-xs tabular-nums">
                <span className="text-[var(--color-text-secondary)]">Date Logged:</span>
                <span className="text-[var(--color-text-main)]">{transaction.date}</span>
              </div>
              <div className="flex justify-between items-center text-xs tabular-nums">
                <span className="text-[var(--color-text-secondary)]">Type:</span>
                <span className={`uppercase font-bold ${transaction.type === 'income' ? 'text-[var(--color-inflow)]' : 'text-[var(--color-outflow)]'}`}>
                  {transaction.type}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs tabular-nums">
                <span className="text-[var(--color-text-secondary)]">Category:</span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)]">
                  {transaction.category}
                </span>
              </div>
              <div className="pt-2 border-t border-[var(--color-border)] flex justify-between items-center tabular-nums">
                <span className="text-xs text-[var(--color-text-secondary)]">Amount:</span>
                <span className={`text-xl font-black amount-display ${transaction.type === 'income' ? 'text-[var(--color-inflow)]' : 'text-[var(--color-text-main)]'}`}>
                  {transaction.type === 'income' ? '+' : '-'}₹{(transaction.amount || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-xs">
              <span className="text-[10px] uppercase font-bold text-[var(--color-text-secondary)] tabular-nums block mb-1">
                Description / Merchant
              </span>
              <p className="text-[var(--color-text-main)] font-medium">{transaction.description}</p>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--color-card-lavender)] border border-[var(--color-border)] flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center justify-center text-[#5243A8] shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <p className="text-xs text-[#5243A8]">
                Categorized into <strong>{transaction.category}</strong> via TF-IDF + Logistic Regression (with LLM fallback when p &lt; 0.6). Editing the category saves an automatic merchant rule.
              </p>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={handleDelete}
                disabled={loading}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs tabular-nums font-bold text-[var(--color-outflow)] bg-[var(--color-accent-peach)] border border-[#F2BEB0] hover:bg-[#FFD3C8] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>

              <button
                onClick={() => setIsEditing(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs tabular-nums font-bold text-[var(--color-text-main)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] cursor-pointer shadow-sm"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Details</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-3.5 text-xs">
            <div>
              <label className="block text-[var(--color-text-secondary)] tabular-nums mb-1">Description / Merchant</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)]"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[var(--color-text-secondary)] tabular-nums mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="any"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)] tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-[var(--color-text-secondary)] tabular-nums mb-1">Date</label>
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)] tabular-nums"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[var(--color-text-secondary)] tabular-nums mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)]"
                >
                  {[
                    'Food & Dining', 'Shopping', 'Transportation', 'Bills & Utilities', 
                    'Entertainment', 'Healthcare', 'Education', 'Travel', 'Income', 'Miscellaneous'
                  ].map(c => <option key={c} value={c} className="bg-[var(--color-bg)] text-[var(--color-text-main)]">{c}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[var(--color-text-secondary)] tabular-nums mb-1">Type</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)] tabular-nums"
                >
                  <option value="expense" className="bg-[var(--color-bg)] text-[var(--color-text-main)]">Expense</option>
                  <option value="income" className="bg-[var(--color-bg)] text-[var(--color-text-main)]">Income</option>
                </select>
              </div>
            </div>

            <div className="pt-2 flex justify-between">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 rounded-xl bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] text-[var(--color-text-main)] font-bold tabular-nums"
              >
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}
