import React, { useState } from 'react';
import { X, Sparkles, Check, AlertCircle, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';

const CATEGORIES = [
  'Auto (AI Categorized)',
  'Food & Dining',
  'Shopping',
  'Transportation',
  'Entertainment',
  'Healthcare',
  'Education',
  'Bills & Utilities',
  'Savings',
  'Income',
  'Miscellaneous'
];

export default function AddTransactionModal({ isOpen, onClose, onSuccess, initialDate = null }) {
  const [formData, setFormData] = useState({
    amount: '',
    date: initialDate || new Date().toISOString().split('T')[0],
    description: '',
    category: 'Auto (AI Categorized)',
    type: 'expense',
    is_recurring: 0
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  React.useEffect(() => {
    if (initialDate && isOpen) {
      setFormData(prev => ({ ...prev, date: initialDate }));
    }
  }, [initialDate, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const amt = parseFloat(formData.amount);
    if (!amt || amt <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }
    if (!formData.description.trim()) {
      setError('Please provide a transaction description.');
      return;
    }

    setLoading(true);
    try {
      const catPayload = formData.category.startsWith('Auto') ? 'Auto' : formData.category;
      await api.createTransaction({
        amount: amt,
        date: formData.date,
        description: formData.description,
        category: catPayload,
        type: formData.type,
        is_recurring: formData.is_recurring ? 1 : 0
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save transaction');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-2xl max-w-md w-full border border-[var(--color-border)] overflow-hidden shadow-2xl relative max-h-[92dvh] sm:max-h-[85vh] flex flex-col">
        {/* Decorative Top Glow */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--color-primary)] to-transparent"></div>

        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between bg-[var(--color-surface)] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[#4338CA] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-[var(--color-text-main)] text-base">New Transaction</h3>
              </div>
              <p className="text-xs text-[var(--color-text-secondary)]">Auto-categorized by FinAgent Machine Learning</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-2 min-w-[44px] min-h-[44px] rounded-xl text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-sidebar)] transition-colors flex items-center justify-center cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto max-h-[calc(90dvh-120px)]">
          {error && (
            <div className="p-3 rounded-lg bg-[var(--color-accent-peach)] border border-[#F2BEB0] text-[var(--color-outflow)] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[var(--color-outflow)]" />
              <span>{error}</span>
            </div>
          )}

          {/* Type Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-xl">
            <button
              type="button"
              onClick={() => setFormData({ ...formData, type: 'expense' })}
              className={`py-2 text-xs font-bold rounded-lg transition-all ${
                formData.type === 'expense'
                  ? 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border border-[#F2BEB0] shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => setFormData({ ...formData, type: 'income' })}
              className={`py-2 text-xs font-bold rounded-lg transition-all ${
                formData.type === 'income'
                  ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA] shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]'
              }`}
            >
              Income
            </button>
          </div>

          {/* Amount */}
          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">Amount (₹)</label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-[#4338CA] font-bold text-sm">₹</span>
              <input
                type="number"
                step="0.01"
                placeholder="0.00"
                value={formData.amount}
                onChange={e => setFormData({ ...formData, amount: e.target.value })}
                className="w-full pl-8 pr-3 py-2 text-sm glass-input rounded-lg"
                required
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">Merchant / Description</label>
            <input
              type="text"
              placeholder="e.g. Swiggy Biryani, Uber to office, Amazon"
              value={formData.description}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 text-sm glass-input rounded-lg"
              required
            />
          </div>

          {/* Category */}
          <div>
            <div className="mb-1">
              <label className="text-xs font-semibold text-[var(--color-text-secondary)]">Category</label>
            </div>
            <select
              value={formData.category}
              onChange={e => setFormData({ ...formData, category: e.target.value })}
              className="w-full px-3 py-2 text-sm glass-input rounded-lg bg-[var(--color-surface)]"
            >
              {CATEGORIES.map(cat => (
                <option key={cat} value={cat} className="bg-[var(--color-surface)] text-[var(--color-text-main)]">{cat}</option>
              ))}
            </select>
          </div>

          {/* Date & Recurring */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">Date</label>
              <input
                type="date"
                value={formData.date}
                onChange={e => setFormData({ ...formData, date: e.target.value })}
                className="w-full px-3 py-2 text-sm glass-input rounded-lg"
                required
              />
            </div>
            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-[var(--color-text-secondary)]">
                <input
                  type="checkbox"
                  checked={formData.is_recurring === 1}
                  onChange={e => setFormData({ ...formData, is_recurring: e.target.checked ? 1 : 0 })}
                  className="w-4 h-4 rounded text-cyan-500 bg-[var(--color-surface)] border-[var(--color-border)] focus:ring-[var(--color-primary)]/50"
                />
                <span>Recurring Monthly</span>
              </label>
            </div>
          </div>

          {/* Buttons */}
          <div className="pt-3 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 text-xs font-semibold text-[var(--color-text-secondary)] bg-[var(--color-sidebar)] border border-[var(--color-border)] rounded-xl hover:bg-[var(--color-sidebar)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 text-xs font-bold text-[var(--color-text-main)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] rounded-xl hover:opacity-95 disabled:opacity-50 shadow-md  transition-all tabular-nums tracking-wide"
            >
              {loading ? 'Processing...' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
