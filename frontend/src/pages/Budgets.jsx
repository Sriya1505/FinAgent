import React, { useState, useEffect } from 'react';
import {
  PiggyBank,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Scale,
  Sparkles,
  RefreshCw,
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
  'Savings',
  'Miscellaneous',
];

export default function Budgets() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Manual budget form
  const [category, setCategory] = useState('Food & Dining');
  const [limit, setLimit] = useState('');
  const [saving, setSaving] = useState(false);

  // Zero-Based Budget Generator (FR4 / Section 6.2.4 / Table 8.2)
  const [zbIncome, setZbIncome] = useState('');
  const [zbPlan, setZbPlan] = useState(null);
  const [zbLoading, setZbLoading] = useState(false);
  const [zbApplying, setZbApplying] = useState(false);
  const [zbMessage, setZbMessage] = useState(null);

  const loadBudgets = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getBudgets();
      setData(res);
    } catch (err) {
      setError(err?.message || 'Unable to load budgets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBudgets();
  }, []);

  const handleSetBudget = async (e) => {
    e.preventDefault();
    const numericLimit = Number(limit);
    if (!numericLimit || numericLimit <= 0) {
      setError('Please enter a valid positive budget limit.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.setBudget({ category, spending_limit: numericLimit });
      setLimit('');
      await loadBudgets();
    } catch (err) {
      setError(err?.message || 'Failed to save budget.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (budgetId) => {
    try {
      await api.deleteBudget(budgetId);
      await loadBudgets();
    } catch (err) {
      setError(err?.message || 'Failed to delete budget.');
    }
  };

  const handlePreviewZeroBased = async () => {
    setZbLoading(true);
    setError(null);
    setZbMessage(null);
    try {
      const plan = await api.buildZeroBasedBudget({
        monthly_income: zbIncome ? Number(zbIncome) : undefined,
        apply: false,
      });
      setZbPlan(plan);
    } catch (err) {
      setError(err?.message || 'Unable to compute zero-based budget.');
    } finally {
      setZbLoading(false);
    }
  };

  const handleApplyZeroBased = async () => {
    setZbApplying(true);
    setError(null);
    try {
      const applied = await api.buildZeroBasedBudget({
        monthly_income: zbIncome ? Number(zbIncome) : undefined,
        apply: true,
      });
      setZbPlan(applied);
      setZbMessage('Zero-based budget plan saved and applied to this month.');
      await loadBudgets();
    } catch (err) {
      setError(err?.message || 'Unable to apply zero-based budget.');
    } finally {
      setZbApplying(false);
    }
  };

  const budgets = data?.budgets || [];
  const totalBudget = Number(data?.total_budget || 0);
  const totalSpent = Number(data?.total_spent || 0);
  const totalRemaining = Number(data?.total_remaining || 0);
  const safeDaily = Number(data?.safe_daily_allowance || 0);
  const overallPct = totalBudget > 0 ? Math.min(100, Math.round((totalSpent / totalBudget) * 100)) : 0;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {error && (
        <div className="p-3.5 rounded-xl bg-[var(--color-accent-peach)] border border-[#F2BEB0] text-[var(--color-outflow)] text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {zbMessage && (
        <div className="p-3.5 rounded-xl bg-[var(--color-accent-mint)] border border-[#B2E3CA] text-[var(--color-inflow)] text-xs flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{zbMessage}</span>
        </div>
      )}

      {/* Top 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="p-5 rounded-2xl bg-[var(--color-card-lavender)] border border-[var(--color-border)]">
          <span className="text-[11px] uppercase font-bold text-[var(--color-text-secondary)]">Total Monthly Budget</span>
          <div className="text-2xl amount-display text-[var(--color-text-main)] mt-1">
            ₹{totalBudget.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-[var(--color-text-secondary)]">{budgets.length} categories planned</span>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--color-card-peach)] border border-[#F5CFC3]">
          <span className="text-[11px] uppercase font-bold text-[var(--color-outflow)]">Spent This Month</span>
          <div className="text-2xl amount-display text-[var(--color-outflow)] mt-1">
            ₹{totalSpent.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-[var(--color-text-secondary)]">{overallPct}% of budget used</span>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--color-card-mint)] border border-[#C6EBD7]">
          <span className="text-[11px] uppercase font-bold text-[var(--color-inflow)]">Remaining Budget</span>
          <div className="text-2xl amount-display text-[var(--color-inflow)] mt-1">
            ₹{totalRemaining.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-[var(--color-text-secondary)]">{data?.days_left || 1} days remaining</span>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--color-card-sky)] border border-[#C3E0FC]">
          <span className="text-[11px] uppercase font-bold text-[#4338CA]">Safe Daily Allowance</span>
          <div className="text-2xl amount-display text-[var(--color-text-main)] mt-1">
            ₹{safeDaily.toLocaleString('en-IN')}/day
          </div>
          <span className="text-[11px] text-[var(--color-text-secondary)]">Remaining ÷ days left</span>
        </div>
      </div>

      {/* Zero-Based Budget Builder (FR4 / Section 6.2.4 / Table 8.2) */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Scale className="w-5 h-5 text-[#4338CA]" />
              <h2 className="text-base font-bold text-[var(--color-text-main)]">
                Zero-Based Monthly Budget Generator
              </h2>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Starts each category from the median of your last 3 months, reserves recurring commitments &amp; goal savings (G − S)/m, and balances Income = Commitments + Allocations + Goal Savings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <input
              type="number"
              min="0"
              placeholder="Monthly income ₹ (optional)"
              value={zbIncome}
              onChange={(e) => setZbIncome(e.target.value)}
              className="w-48 px-3 py-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-xs text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)] min-h-[44px]"
            />
            <button
              type="button"
              disabled={zbLoading}
              onClick={handlePreviewZeroBased}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-primary-text)] border border-[var(--color-border-strong)] font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {zbLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>Auto-Build Zero-Based Plan</span>
            </button>
          </div>
        </div>

        {zbPlan && (
          <div className="p-4 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] space-y-4 tabular-nums">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs space-y-0.5">
                <p className="font-bold text-[var(--color-text-main)]">
                  Proposed Zero-Based Plan for {zbPlan.month}
                </p>
                <p className="text-[var(--color-text-secondary)]">
                  Income: <strong>₹{Number(zbPlan.total_income || 0).toLocaleString('en-IN')}</strong> =
                  Category Allocations (<strong>₹{Number(zbPlan.allocations_total || 0).toLocaleString('en-IN')}</strong>) +
                  Goal Savings &amp; Buffer (<strong>₹{Number(zbPlan.goal_savings_total || 0).toLocaleString('en-IN')}</strong>) ·
                  Unassigned: <strong>₹{Number(zbPlan.unassigned_balance || 0).toLocaleString('en-IN')}</strong>
                </p>
              </div>
              <button
                type="button"
                disabled={zbApplying || !zbPlan.lines?.length}
                onClick={handleApplyZeroBased}
                className="px-4 py-2 rounded-xl bg-[var(--color-accent-mint)] hover:bg-[#C6EBD7] text-[var(--color-inflow)] border border-[#B2E3CA] font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                {zbApplying ? 'Applying...' : 'Accept & Apply Plan'}
              </button>
            </div>

            {zbPlan.lines?.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {zbPlan.lines.map((line, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[var(--color-text-main)]">{line.category}</p>
                      <p className="text-[11px] text-[var(--color-text-secondary)] truncate">{line.rationale}</p>
                    </div>
                    <span className="font-bold text-[var(--color-text-main)] amount-display shrink-0">
                      ₹{Number(line.planned_amount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--color-text-secondary)]">
                Add at least a few transactions or an income figure to generate category medians.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Single Category Budget */}
      <form
        onSubmit={handleSetBudget}
        className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] flex flex-wrap items-end gap-3 shadow-xs"
      >
        <div className="flex-1 min-w-[180px]">
          <label className="block text-[11px] font-bold uppercase text-[var(--color-text-secondary)] mb-1">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-xs text-[var(--color-text-main)] min-h-[44px]"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-[180px]">
          <label className="block text-[11px] font-bold uppercase text-[var(--color-text-secondary)] mb-1">
            Monthly Limit (₹)
          </label>
          <input
            type="number"
            min="1"
            step="1"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            placeholder="e.g. 5000"
            className="w-full px-3 py-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-xs text-[var(--color-text-main)] min-h-[44px]"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-primary-text)] border border-[var(--color-border-strong)] font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Limit'}</span>
        </button>
      </form>

      {/* Active Category Budget Cards */}
      {loading ? (
        <div className="p-8 text-center text-xs text-[var(--color-text-secondary)]">Loading budgets...</div>
      ) : budgets.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] text-center space-y-2">
          <PiggyBank className="w-10 h-10 text-[#4338CA] mx-auto" />
          <h3 className="text-base font-bold text-[var(--color-text-main)]">No Monthly Budgets Set Yet</h3>
          <p className="text-xs text-[var(--color-text-secondary)] max-w-md mx-auto">
            Click <strong>Auto-Build Zero-Based Plan</strong> above to allocate your income automatically from your 3-month spending history, or set individual category limits manually.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 tabular-nums">
          {budgets.map((b) => {
            const pct = Math.min(100, Math.round(Number(b.utilization_pct || 0)));
            const barColor =
              b.status === 'EXCEEDED'
                ? 'bg-[#D95C6E]'
                : b.status === 'WARNING'
                ? 'bg-[#E5A93B]'
                : 'bg-[#269B6C]';
            const badgeStyle =
              b.status === 'EXCEEDED'
                ? 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border-[#F2BEB0]'
                : b.status === 'WARNING'
                ? 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border-[#EBD89B]'
                : 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border-[#B2E3CA]';

            return (
              <div
                key={b.budget_id || b.category}
                className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-3 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--color-text-main)]">{b.category}</h3>
                    <span className="text-xs text-[var(--color-text-secondary)]">
                      ₹{Number(b.spent || 0).toLocaleString('en-IN')} spent of ₹{Number(b.spending_limit || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeStyle}`}>
                      {b.utilization_pct}% · {b.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(b.budget_id)}
                      className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-outflow)] hover:bg-[var(--color-accent-peach)] transition-colors"
                      title="Delete budget"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="w-full h-2.5 rounded-full bg-[var(--color-bg)] border border-[var(--color-border)] overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--color-text-secondary)]">Remaining</span>
                  <span
                    className={`font-bold ${
                      Number(b.remaining || 0) < 0 ? 'text-[var(--color-outflow)]' : 'text-[var(--color-inflow)]'
                    }`}
                  >
                    ₹{Number(b.remaining || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
