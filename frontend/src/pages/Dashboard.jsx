import React, { useState, useEffect } from 'react';
import { 
  Wallet, 
  TrendingUp, 
  TrendingDown, 
  PiggyBank, 
  AlertTriangle, 
  ArrowUpRight, 
  ArrowDownRight, 
  ShieldCheck, 
  Sparkles, 
  Plus, 
  UploadCloud, 
  Layers, 
  ChevronRight, 
  Calendar,
  ExternalLink,
  Receipt,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../services/api';
import { FinnyMascot, useFinny, CategoryTransactionsModal } from '../components/finny';
import FinancialTooltip from '../components/FinancialTooltip';
import { 
  BalanceHistoryModal, 
  InflowDetailsModal, 
  OutflowDetailsModal, 
  SavingsBreakdownModal, 
  MonthCashflowDetailsModal, 
  TransactionDetailModal 
} from '../components/DashboardModals';

export default function Dashboard({ onAddTx, onUploadCsv, onNavigate, onOpenCalendar }) {
  const [dataState, setDataState] = useState(() => api.handleOfflineFallback('/dashboard'));
  const data = dataState || api.handleOfflineFallback('/dashboard');
  const setData = setDataState;
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Interactive Card Modal states
  const [activeCardModal, setActiveCardModal] = useState(null); // 'balance' | 'inflow' | 'outflow' | 'savings' | null
  const [inspectCategory, setInspectCategory] = useState(null);
  const [inspectMonth, setInspectMonth] = useState(null);
  const [inspectTx, setInspectTx] = useState(null);

  const { reactToFinancials, reactToPage } = useFinny();

  useEffect(() => {
    reactToPage('dashboard');
  }, [reactToPage]);

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const [res, txRes] = await Promise.all([
        api.getDashboard().catch(() => api.handleOfflineFallback('/dashboard')),
        api.getTransactions().catch(() => ({ transactions: [] }))
      ]);
      const safeData = res || api.handleOfflineFallback('/dashboard');
      setData(safeData);
      setTransactions(txRes?.transactions || safeData?.recent_transactions || []);
      setError(null);
      if (safeData) {
        reactToFinancials({
          budgetUtilization: safeData.budget_utilization_pct || 0,
          completedGoalsCount: (safeData.savings_goals || []).filter(g => g.progress_pct >= 100).length,
          hasAnomalies: Boolean(safeData.recent_anomaly),
          transactionsCount: (txRes?.transactions || safeData?.recent_transactions || []).length
        });
      }
    } catch (err) {
      console.warn('Dashboard fetch warning, using local state:', err);
      const fallback = api.handleOfflineFallback('/dashboard');
      setData(fallback);
      setTransactions(fallback.recent_transactions || []);
      setError(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-12 h-12 rounded-full border-2 border-[var(--color-border)] border-t-[var(--color-text-main)] animate-spin"></div>
          </div>
          <div className="text-center">
            <p className="text-xs font-medium text-[var(--color-text-main)] tracking-wider uppercase">Loading Quantum Ledger...</p>
            <p className="text-[11px] text-[var(--color-text-secondary)] mt-0.5">Deterministic Python Math Syncing</p>
          </div>
        </div>
      </div>
    );
  }

  // Calculate highest spend category
  const categories = Object.entries(data.category_breakdown || {});
  const totalCatSpend = categories.reduce((acc, curr) => acc + curr[1], 0);
  const hasTransactions = (transactions && transactions.length > 0) || (data.recent_transactions && data.recent_transactions.length > 0);
  const hasTrends = data.monthly_trends && data.monthly_trends.length > 0;

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8 max-w-7xl mx-auto overflow-x-hidden">
      
      {error && (
        <div className="p-3 bg-[var(--color-accent-butter)] border border-[#EBD89B] rounded-2xl text-[var(--color-warning-text)] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#B98500] animate-pulse"></span>
            <span>Server sync paused. Displaying local quantum ledger telemetry.</span>
          </div>
          <button 
            onClick={fetchDashboard}
            className="px-2.5 py-1 bg-[var(--color-surface)] hover:bg-[var(--color-sidebar)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-main)] transition-colors cursor-pointer min-h-[36px]"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* Top Quick Actions Bar */}
      <div className="flex flex-wrap items-center justify-start sm:justify-end gap-2 pb-2 border-b border-[var(--color-border)]">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {onOpenCalendar && (
            <button
              onClick={onOpenCalendar}
              className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[var(--color-text-main)] bg-[var(--color-accent-sky)] border border-[var(--color-border)] hover:bg-[#C6E4FF] rounded-xl transition-all cursor-pointer"
              title="Inspect calendar & transactions by date"
            >
              <Calendar className="w-3.5 h-3.5 text-[var(--color-text-main)]" />
              <span>Calendar</span>
            </button>
          )}
          <button
            onClick={onUploadCsv}
            className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[var(--color-text-main)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl hover:bg-[var(--color-sidebar)] hover:border-[var(--color-border-strong)] transition-all cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5 text-[var(--color-text-secondary)]" />
            <span>Upload</span>
          </button>
          <button
            onClick={onAddTx}
            className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-[var(--color-primary-text)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] rounded-xl transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {/* Finny Mascot Real-Time Financial Companion Banner */}
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6 relative overflow-hidden">
        <FinnyMascot
          state={
            (data.savings_goals || []).some(g => g.progress_pct >= 100) 
              ? 'celebrating' 
              : (data.budget_utilization_pct > 100 || data.recent_anomaly)
                ? 'concerned'
                : (hasTransactions ? 'happy' : 'idle')
          }
          size="lg"
          interactive={true}
        />
        <div className="flex-1 space-y-1.5 min-w-0 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="font-heading font-bold text-[var(--color-text-main)] text-base tracking-tight flex items-center gap-2">
              Finny Financial Telemetry
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-inflow)] animate-pulse"></span>
            </span>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium ${
              (data.savings_goals || []).some(g => g.progress_pct >= 100)
                ? 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border border-[#EBD89B]'
                : (data.budget_utilization_pct > 100 || data.recent_anomaly)
                  ? 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border border-[#F5B8A8]'
                  : 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B5E5CE]'
            }`}>
              {(data.savings_goals || []).some(g => g.progress_pct >= 100)
                ? 'Goal Achieved'
                : (data.budget_utilization_pct > 100)
                  ? 'Budget Warning'
                  : 'Healthy Flow'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed font-normal">
            {(() => {
              const hour = new Date().getHours();
              const timeGreeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
              if ((data.savings_goals || []).some(g => g.progress_pct >= 100)) {
                return `Woohoo! You reached a savings goal! I'm so proud of your dedication! 🎉`;
              }
              if (data.budget_utilization_pct > 100) {
                return `${timeGreeting}! Spending is a bit high this month. Let's look over your categories together.`;
              }
              if (data.recent_anomaly) {
                return `${timeGreeting}! I noticed an unusual transaction on your ledger. Take a look when you have a moment.`;
              }
              if (hasTransactions) {
                return `${timeGreeting}! Your finances are running smoothly today. Let me know if you want to explore anything! ✨`;
              }
              return `${timeGreeting}! Welcome to FinAgent! Upload a statement or add your first expense whenever you're ready. 🐻`;
            })()}
          </p>
        </div>
      </div>

      {/* Anomaly Banner ONLY if an authentic anomaly exists */}
      {data.recent_anomaly && (
        <div className="p-4 rounded-2xl bg-[var(--color-accent-butter)] border border-[#EBD89B] flex flex-col sm:flex-row items-start justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-[var(--color-surface)] border border-[#EBD89B] rounded-xl text-[var(--color-warning-text)] shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--color-surface)] text-[var(--color-warning-text)] border border-[#EBD89B]">
                  <FinancialTooltip term="anomaly">Anomaly Detected</FinancialTooltip> ({data.recent_anomaly.severity} Severity)
                </span>
                <span className="text-xs text-[var(--color-warning-text)] tabular-nums">{data.recent_anomaly.date}</span>
              </div>
              <h4 className="font-heading font-semibold text-[var(--color-text-main)] text-sm mt-1 tabular-nums">{data.recent_anomaly.description} – ₹{Number(data.recent_anomaly.amount || 0).toLocaleString('en-IN')}</h4>
              <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">{data.recent_anomaly.reason}</p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('insights')}
            className="text-xs font-medium text-[var(--color-text-main)] hover:bg-[var(--color-primary)] bg-[var(--color-surface)] border border-[var(--color-border)] px-3.5 py-1.5 rounded-xl transition-all shrink-0 cursor-pointer"
          >
            Review in AI Insights →
          </button>
        </div>
      )}

      {/* ================= 4 CORE FINANCIAL METRIC CARDS (LAVENDER, MINT, PEACH, SKY) ================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* 1. Total Balance Card — Pale Lavender */}
        <motion.div 
          whileHover={{ y: -3, scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setActiveCardModal('balance')}
          className="bg-[var(--color-card-lavender)] p-5 rounded-2xl relative overflow-hidden group border border-[var(--color-border)] hover:border-[var(--color-border-strong)] transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between text-[var(--color-text-secondary)] mb-2 relative z-10">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-secondary)] flex items-center gap-1">
              <FinancialTooltip term="current_balance">Current Balance</FinancialTooltip>
            </span>
            <div className="w-8 h-8 rounded-lg bg-[var(--color-primary)] border border-[var(--color-border-strong)] text-[var(--color-text-main)] flex items-center justify-center transition-colors">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl amount-display text-[var(--color-text-main)] relative z-10">
            ₹{(data.current_balance || 0).toLocaleString('en-IN')}
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-[var(--color-text-secondary)] font-medium relative z-10">
            <span className="flex items-center gap-1.5 text-[var(--color-text-main)]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#4F46A5]" />
              <span>Verified Balance</span>
            </span>
            <span className="text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-main)] flex items-center gap-0.5 text-[10px]">
              Inspect <ChevronRight className="w-3 h-3" />
            </span>
          </div>
        </motion.div>

        {/* 2. Monthly Inflow Card — Pale Mint */}
        <motion.div 
          whileHover={{ y: -3, scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setActiveCardModal('inflow')}
          className="bg-[var(--color-card-mint)] p-5 rounded-2xl relative overflow-hidden group border border-[#C6EBD7] hover:border-[#9FDAC0] transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between text-[var(--color-text-secondary)] mb-2 relative z-10">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-inflow)] flex items-center gap-1">
              <FinancialTooltip term="inflow">Monthly Inflow</FinancialTooltip>
            </span>
            <div className="w-8 h-8 rounded-lg bg-[var(--color-accent-mint)] border border-[#B2E3CA] text-[var(--color-inflow)] flex items-center justify-center transition-colors">
              <ArrowDownRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl amount-display text-[var(--color-inflow)] relative z-10">
            +₹{(data.monthly_income || 0).toLocaleString('en-IN')}
          </div>
          <div className="mt-3 text-[11px] text-[var(--color-text-secondary)] font-normal relative z-10 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[var(--color-inflow)] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-inflow)]"></span>
              Salary & Active Credits
            </span>
            <span className="text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-main)] flex items-center gap-0.5 text-[10px]">
              View All <ChevronRight className="w-3 h-3" />
            </span>
          </div>
        </motion.div>

        {/* 3. Monthly Outflow Card — Pale Peach */}
        <motion.div 
          whileHover={{ y: -3, scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setActiveCardModal('outflow')}
          className="bg-[var(--color-card-peach)] p-5 rounded-2xl relative overflow-hidden group border border-[#F5CFC3] hover:border-[#EBB4A3] transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between text-[var(--color-text-secondary)] mb-2 relative z-10">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-outflow)] flex items-center gap-1">
              <FinancialTooltip term="outflow">Monthly Outflow</FinancialTooltip>
            </span>
            <div className="w-8 h-8 rounded-lg bg-[var(--color-accent-peach)] border border-[#F2BEB0] text-[var(--color-outflow)] flex items-center justify-center transition-colors">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl amount-display text-[var(--color-outflow)] relative z-10">
            -₹{(data.monthly_expense || 0).toLocaleString('en-IN')}
          </div>
          <div className="mt-3 text-[11px] text-[var(--color-text-secondary)] font-normal relative z-10 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[var(--color-outflow)] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-outflow)]"></span>
              {categories.length} Active Categories
            </span>
            <span className="text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-main)] flex items-center gap-0.5 text-[10px]">
              Inspect <ChevronRight className="w-3 h-3" />
            </span>
          </div>
        </motion.div>

        {/* 4. Monthly Savings Card — Pale Sky */}
        <motion.div 
          whileHover={{ y: -3, scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setActiveCardModal('savings')}
          className="bg-[var(--color-card-sky)] p-5 rounded-2xl relative overflow-hidden group border border-[#C3E0FC] hover:border-[#9CCBF9] transition-all cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between text-[var(--color-text-secondary)] mb-2 relative z-10">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-secondary)] flex items-center gap-1">
              <FinancialTooltip term="savings_rate">Monthly Savings</FinancialTooltip>
            </span>
            <div className="w-8 h-8 rounded-lg bg-[var(--color-accent-sky)] border border-[#B2D7FA] text-[var(--color-text-main)] flex items-center justify-center transition-colors">
              <PiggyBank className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl amount-display text-[var(--color-text-main)] relative z-10">
            ₹{(data.monthly_savings || 0).toLocaleString('en-IN')}
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] relative z-10">
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded font-medium bg-[var(--color-surface)] border border-[#B2D7FA] text-[var(--color-text-main)] tabular-nums">
                {data.savings_rate_pct || 0}% Rate
              </span>
            </div>
            <span className="text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-main)] flex items-center gap-0.5 text-[10px]">
              Goals <ChevronRight className="w-3 h-3" />
            </span>
          </div>
        </motion.div>
      </div>

      {/* ================= BUDGET RUNWAY INTERACTIVE TELEMETRY ================= */}
      <div 
        onClick={() => onNavigate('budgets')}
        className="bg-[var(--color-surface)] p-6 rounded-3xl relative overflow-hidden border border-[var(--color-border)] hover:border-[var(--color-border-strong)] transition-all cursor-pointer group shadow-xs"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 relative z-10">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 text-[10px] font-medium bg-[var(--color-sidebar)] text-[var(--color-text-main)] rounded-full border border-[var(--color-border)] uppercase tracking-wider">
                SMART RUNWAY TELEMETRY
              </span>
              <span className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                Days Remaining: <strong className="text-[var(--color-text-main)]">{data.days_left_in_month} days</strong>
              </span>
            </div>
            <h3 className="text-lg font-heading font-semibold text-[var(--color-text-main)] mt-1.5 flex items-center gap-2">
              <span>Monthly Budget Utilization:</span>
              <span className="text-[#4F46A5] amount-display">{data.budget_utilization_pct || 0}%</span>
              <span className="text-xs text-[var(--color-text-secondary)] opacity-0 group-hover:opacity-100 transition-opacity font-normal">
                (Click to Manage Budgets →)
              </span>
            </h3>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1 tabular-nums">
              {data.total_budget > 0 ? (
                <>Safe spending pace: <strong className="text-[var(--color-inflow)]">₹{(data.safe_daily_allowance || 0).toLocaleString('en-IN')}/day</strong> for the rest of this month.</>
              ) : (
                <span className="text-[var(--color-text-secondary)]">No monthly budgets created yet. Click here to assign category limits!</span>
              )}
            </p>
          </div>

          <div className="w-full md:w-80">
            <div className="flex justify-between text-xs font-medium mb-1.5 tabular-nums">
              <span className="text-[var(--color-text-secondary)]">Spent: ₹{(data.monthly_expense || 0).toLocaleString('en-IN')}</span>
              <span className="text-[var(--color-text-main)]">Cap: ₹{(data.total_budget || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="w-full h-3.5 bg-[var(--color-bg)] rounded-full overflow-hidden border border-[var(--color-border)] p-0.5">
              <div 
                className={`h-full rounded-full transition-all duration-700 ${
                  (data.budget_utilization_pct || 0) > 100 
                    ? 'bg-[#D95C6E]' 
                    : (data.budget_utilization_pct || 0) > 80 
                    ? 'bg-[#E5A93B]' 
                    : 'bg-[#7B6FE0]'
                }`}
                style={{ width: `${Math.min(100, data.budget_utilization_pct || 0)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ================= INTERACTIVE CHARTS GRID ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Income vs Expenses Bar Chart with Clickable Months */}
        <div className="lg:col-span-2 bg-[var(--color-surface)] p-6 rounded-3xl border border-[var(--color-border)] flex flex-col justify-between shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-heading font-semibold text-[var(--color-text-main)]">Monthly Cashflow Trend</h3>
                <span className="text-[10px] px-2 py-0.5 bg-[var(--color-accent-sky)] text-[var(--color-text-main)] border border-[var(--color-border)] rounded-full">
                  Click Column to Inspect
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-secondary)]">Income vs Expense Distribution</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#269B6C]"></span>
                <span className="text-[var(--color-text-secondary)]">Income</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#D95C6E]"></span>
                <span className="text-[var(--color-text-secondary)]">Expenses</span>
              </div>
            </div>
          </div>

          {/* SVG Bar Chart with Click Handlers */}
          {hasTrends ? (
            <div className="h-56 flex items-end gap-6 pt-6 pb-2 border-b border-[var(--color-border)] relative">
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                <div className="border-b border-[var(--color-border)]/70 w-full"></div>
                <div className="border-b border-[var(--color-border)]/70 w-full"></div>
                <div className="border-b border-[var(--color-border)]/70 w-full"></div>
              </div>

              {data.monthly_trends.map((item, idx) => {
                const maxVal = Math.max(...data.monthly_trends.flatMap(m => [m.income, m.expense]), 50000);
                const incHeight = Math.max(12, (item.income / maxVal) * 160);
                const expHeight = Math.max(12, (item.expense / maxVal) * 160);

                return (
                  <div 
                    key={idx} 
                    onClick={() => setInspectMonth(item)}
                    className="flex-1 flex flex-col items-center gap-2 group z-10 cursor-pointer"
                    title={`Click to inspect ${item.month} details`}
                  >
                    <div className="w-full flex items-end justify-center gap-2 h-44">
                      <div 
                        className="w-5 sm:w-6 bg-[#269B6C] hover:bg-[#137A52] rounded-t-lg transition-all group-hover:scale-105"
                        style={{ height: `${incHeight}px` }}
                      />
                      <div 
                        className="w-5 sm:w-6 bg-[#D95C6E] hover:bg-[#B83A4B] rounded-t-lg transition-all group-hover:scale-105"
                        style={{ height: `${expHeight}px` }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-main)] transition-colors tabular-nums">
                      {item.month}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center border border-dashed border-[var(--color-border-strong)] rounded-2xl bg-[var(--color-bg)] p-6 text-center space-y-2">
              <TrendingUp className="w-8 h-8 text-[var(--color-text-secondary)]/60 mx-auto" />
              <p className="text-sm font-medium text-[var(--color-text-main)]">No historical cashflow data yet</p>
              <p className="text-xs text-[var(--color-text-secondary)] max-w-sm">Add income or expenses to visualize monthly distributions and savings trends.</p>
              <button
                onClick={onAddTx}
                className="mt-2 px-3 py-1.5 text-xs font-medium text-[var(--color-primary-text)] bg-[var(--color-primary)] border border-[var(--color-border-strong)] rounded-xl hover:bg-[var(--color-primary-hover)] transition-all cursor-pointer"
              >
                + Add Transaction
              </button>
            </div>
          )}

          <div className="mt-3.5 flex items-center justify-between text-xs text-[var(--color-text-secondary)]">
            <span>Average Monthly Savings: <strong className="text-[var(--color-text-main)] tabular-nums">₹{hasTrends ? Math.round(data.monthly_trends.reduce((acc, curr) => acc + curr.savings, 0) / data.monthly_trends.length).toLocaleString('en-IN') : '0'}</strong></span>
          </div>
        </div>

        {/* Category Breakdown with Clickable Category Slices */}
        <div className="bg-[var(--color-surface)] p-6 rounded-3xl border border-[var(--color-border)] flex flex-col shadow-xs">
          <div className="mb-4">
            <h3 className="text-base font-heading font-semibold text-[var(--color-text-main)] flex items-center gap-2">
              Spending by Category
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--color-sidebar)] text-[var(--color-text-main)] border border-[var(--color-border)] font-normal">
                Click to Filter
              </span>
            </h3>
            <p className="text-xs text-[var(--color-text-secondary)]">Click any category bar to inspect transactions</p>
          </div>

          {categories.length > 0 ? (
            <div className="space-y-3 flex-1 overflow-y-auto pr-1">
              {categories.slice(0, 6).map(([cat, amt], idx) => {
                const pct = totalCatSpend > 0 ? Math.round((amt / totalCatSpend) * 100) : 0;
                const barColors = [
                  'bg-[#8A7EEB]',
                  'bg-[#5BA4E5]',
                  'bg-[#3AA87B]',
                  'bg-[#E5A93B]',
                  'bg-[#E07A88]',
                  'bg-[#A38AE6]'
                ];
                const barColor = barColors[idx % barColors.length];

                return (
                  <div 
                    key={cat} 
                    onClick={() => setInspectCategory(cat)}
                    className="p-2.5 rounded-xl bg-[var(--color-bg)] hover:bg-[var(--color-sidebar)] border border-transparent hover:border-[var(--color-border)] transition-all cursor-pointer group"
                    title={`Click to inspect all ${cat} transactions`}
                  >
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-[var(--color-text-main)] transition-colors flex items-center gap-1.5">
                        <span>{cat}</span>
                        <ChevronRight className="w-3 h-3 text-[var(--color-text-secondary)] opacity-0 group-hover:opacity-100 transition-opacity" />
                      </span>
                      <span className="font-medium text-[var(--color-text-main)] tabular-nums">
                        ₹{Number(amt || 0).toLocaleString('en-IN')} <span className="text-[var(--color-text-secondary)]">({pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[var(--color-surface)] rounded-full overflow-hidden border border-[var(--color-border)]">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-[var(--color-text-secondary)] space-y-2">
              <Layers className="w-8 h-8 text-[var(--color-text-secondary)]/50" />
              <p className="font-medium text-[var(--color-text-main)]">No category spending recorded yet</p>
              <p className="text-[11px] text-[var(--color-text-secondary)]">Categorized expenses will appear here automatically.</p>
            </div>
          )}

          <button
            onClick={() => onNavigate('budgets')}
            className="w-full mt-4 py-2.5 text-xs font-medium text-[var(--color-text-main)] bg-[var(--color-sidebar)] border border-[var(--color-border)] rounded-xl hover:bg-[var(--color-primary)] transition-all cursor-pointer"
          >
            Manage Category Budgets →
          </button>
        </div>
      </div>

      {/* ================= RECENT TRANSACTIONS TABLE (CLICK ROW TO VIEW/EDIT) ================= */}
      <div className="bg-[var(--color-surface)] rounded-3xl border border-[var(--color-border)] overflow-hidden shadow-xs">
        <div className="p-6 border-b border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--color-bg)]/60">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-heading font-semibold text-[var(--color-text-main)]">Recent Transactions</h3>
              <span className="text-[10px] px-2 py-0.5 bg-[var(--color-accent-sky)] text-[var(--color-text-main)] border border-[var(--color-border)] rounded-full">
                Click Row to Edit / Inspect
              </span>
            </div>
          </div>
          <button
            onClick={() => onNavigate('transactions')}
            className="text-xs font-medium text-[#4F46A5] hover:underline cursor-pointer flex items-center gap-1 tabular-nums"
          >
            <span>View All ({transactions.length})</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {hasTransactions ? (
          <div>
            {/* Mobile Stacked Cards View (< 640px) */}
            <div className="block sm:hidden divide-y divide-[var(--color-border)]">
              {(transactions.length > 0 ? transactions.slice(0, 6) : (data.recent_transactions || [])).map((tx) => (
                <div 
                  key={tx.transaction_id || tx.id} 
                  onClick={() => setInspectTx(tx)}
                  className="p-4 hover:bg-[var(--color-bg)] active:bg-[var(--color-sidebar)] transition-colors cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--color-text-main)] text-sm truncate">{tx.description}</span>
                    <span className={`font-semibold text-sm shrink-0 tabular-nums ${
                      tx.type === 'income' ? 'text-[var(--color-inflow)]' : 'text-[var(--color-outflow)]'
                    }`}>
                      {tx.type === 'income' ? '+' : '-'}₹{Number(tx.amount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[var(--color-text-secondary)] tabular-nums">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--color-sidebar)] text-[var(--color-text-main)] border border-[var(--color-border)] text-[11px]">
                      {tx.category}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 text-[10px] font-medium rounded uppercase ${
                        tx.type === 'income' 
                          ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B5E5CE]' 
                          : 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border border-[#F5B8A8]'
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
                <thead className="bg-[var(--color-bg)] text-[var(--color-text-secondary)] text-[11px] uppercase font-medium tracking-wider border-b border-[var(--color-border)]">
                  <tr>
                    <th className="px-6 py-3.5">Date</th>
                    <th className="px-6 py-3.5">Description</th>
                    <th className="px-6 py-3.5">Category</th>
                    <th className="px-6 py-3.5">Type</th>
                    <th className="px-6 py-3.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {(transactions.length > 0 ? transactions.slice(0, 6) : (data.recent_transactions || [])).map((tx) => (
                    <tr 
                      key={tx.transaction_id || tx.id} 
                      onClick={() => setInspectTx(tx)}
                      className="hover:bg-[var(--color-bg)] transition-colors cursor-pointer group"
                      title="Click to view details or edit transaction"
                    >
                      <td className="px-6 py-3.5 text-xs text-[var(--color-text-secondary)] whitespace-nowrap tabular-nums">{tx.date}</td>
                      <td className="px-6 py-3.5 font-medium text-[var(--color-text-main)] transition-colors">
                        {tx.description}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-[var(--color-sidebar)] text-[var(--color-text-main)] border border-[var(--color-border)]">
                          {tx.category}
                        </span>
                      </td>
                      <td className="px-6 py-3.5">
                        <span className={`px-2 py-0.5 text-[10px] font-medium rounded uppercase ${
                          tx.type === 'income' 
                            ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B5E5CE]' 
                            : 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border border-[#F5B8A8]'
                        }`}>
                          {tx.type}
                        </span>
                      </td>
                      <td className={`px-6 py-3.5 text-right font-semibold tabular-nums ${
                        tx.type === 'income' ? 'text-[var(--color-inflow)]' : 'text-[var(--color-outflow)]'
                      }`}>
                        {tx.type === 'income' ? '+' : '-'}₹{(tx.amount || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="p-12 text-center space-y-3">
            <p className="text-[var(--color-text-main)] text-sm font-medium">No transactions yet. Add your first transaction.</p>
            <p className="text-xs text-[var(--color-text-secondary)] max-w-sm mx-auto">
              Record a purchase or upload your financial documents (PDF, Excel, Images, CSV) to populate your dashboard metrics and AI insights.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={onAddTx}
                className="px-4 py-2 text-xs font-medium text-[var(--color-primary-text)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] rounded-xl cursor-pointer"
              >
                + Add First Transaction
              </button>
              <button
                onClick={onUploadCsv}
                className="px-4 py-2 text-xs font-medium text-[var(--color-text-main)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl hover:bg-[var(--color-sidebar)] transition-all cursor-pointer"
              >
                Upload Financial Documents
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ================= MODALS & EXPANDABLE PANELS ================= */}

      {/* 1. Current Balance Telemetry Modal */}
      {activeCardModal === 'balance' && (
        <BalanceHistoryModal
          data={data}
          onClose={() => setActiveCardModal(null)}
          onNavigate={onNavigate}
        />
      )}

      {/* 2. Monthly Inflow Details Modal */}
      {activeCardModal === 'inflow' && (
        <InflowDetailsModal
          transactions={transactions}
          onClose={() => setActiveCardModal(null)}
          onNavigate={onNavigate}
        />
      )}

      {/* 3. Monthly Outflow Details Modal */}
      {activeCardModal === 'outflow' && (
        <OutflowDetailsModal
          transactions={transactions}
          categories={categories}
          onClose={() => setActiveCardModal(null)}
          onNavigate={onNavigate}
        />
      )}

      {/* 4. Monthly Savings & Feasibility Modal */}
      {activeCardModal === 'savings' && (
        <SavingsBreakdownModal
          data={data}
          onClose={() => setActiveCardModal(null)}
          onNavigate={onNavigate}
        />
      )}

      {/* 5. Category Transactions Deep Dive Modal */}
      {inspectCategory && (
        <CategoryTransactionsModal
          category={inspectCategory}
          transactions={transactions}
          onClose={() => setInspectCategory(null)}
        />
      )}

      {/* 6. Month Cashflow Inspector Modal */}
      {inspectMonth && (
        <MonthCashflowDetailsModal
          monthData={inspectMonth}
          onClose={() => setInspectMonth(null)}
        />
      )}

      {/* 7. Single Transaction Detail & Live Edit Modal */}
      {inspectTx && (
        <TransactionDetailModal
          transaction={inspectTx}
          onClose={() => setInspectTx(null)}
          onUpdated={fetchDashboard}
          onDeleted={fetchDashboard}
          apiInstance={api}
        />
      )}
    </div>
  );
}
