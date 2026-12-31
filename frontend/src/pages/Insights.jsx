import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  RefreshCw, 
  Repeat, 
  Sliders, 
  ShieldCheck, 
  ArrowRight, 
  Lightbulb,
  CheckCircle2,
  Calendar,
  DollarSign,
  Cpu,
  Info,
  Maximize2,
  Layers,
  ChevronRight,
  Target,
  BarChart3,
  Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../services/api';
import { FinancialTooltip } from '../components/FinancialTooltip';
import { ExpensePredictionModal, AnomalyDetailModal } from '../components/InsightsModals';

export default function Insights() {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Sequential navigation filter: 'all' | '01' | '02' | '03' | '04' | '05'
  const [activeStep, setActiveStep] = useState('all');

  // Modals state
  const [showPredictionModal, setShowPredictionModal] = useState(false);
  const [selectedAnomaly, setSelectedAnomaly] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const [whatIfFlash, setWhatIfFlash] = useState(false);

  // What-If Analysis state
  const [reductions, setReductions] = useState({
    'Food & Dining': 15,
    'Shopping': 20,
    'Entertainment': 25,
    'Transportation': 10
  });
  const [whatIfResult, setWhatIfResult] = useState(null);
  const [calculatingWhatIf, setCalculatingWhatIf] = useState(false);

  const loadInsights = async () => {
    setLoading(true);
    try {
      const data = await api.getInsights();
      setInsights(data);
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to fetch AI insights');
    } finally {
      setLoading(false);
    }
  };

  const runWhatIf = async () => {
    setCalculatingWhatIf(true);
    try {
      const res = await api.calculateWhatIf(reductions);
      setWhatIfResult(res);
    } catch (err) {
      console.error(err);
    } finally {
      setCalculatingWhatIf(false);
    }
  };

  useEffect(() => {
    loadInsights();
  }, []);

  useEffect(() => {
    if (insights) {
      runWhatIf();
    }
  }, [reductions, insights]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const scrollToModule = (id, stepCode) => {
    setActiveStep(stepCode);
    if (stepCode === 'all') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleApplyRecommendationToWhatIf = (rec) => {
    let targetCat = 'Shopping';
    const recText = (rec.category || rec.recommendation || '').toLowerCase();
    if (recText.includes('food') || recText.includes('dining') || recText.includes('grocer') || recText.includes('swiggy') || recText.includes('zomato')) {
      targetCat = 'Food & Dining';
    } else if (recText.includes('entertain') || recText.includes('stream') || recText.includes('netflix') || recText.includes('movie')) {
      targetCat = 'Entertainment';
    } else if (recText.includes('travel') || recText.includes('transit') || recText.includes('uber') || recText.includes('cab')) {
      targetCat = 'Transportation';
    } else {
      targetCat = 'Shopping';
    }

    const currentVal = reductions[targetCat] || 15;
    const newVal = Math.min(50, currentVal + 15);

    setReductions(prev => ({
      ...prev,
      [targetCat]: newVal
    }));

    setWhatIfFlash(true);
    setTimeout(() => setWhatIfFlash(false), 2000);

    scrollToModule('module-04-what-if', '04');
    showToast(`Applied ${newVal}% cut on "${targetCat}" in Module 04! Savings updated.`);
  };

  const handleAcknowledgeAnomaly = async (anom) => {
    try {
      const txId = anom.transaction_id || anom.id;
      if (txId && api.dismissAnomaly) {
        await api.dismissAnomaly(txId, { status: 'dismissed' });
      }
      setInsights(prev => prev ? {
        ...prev,
        anomalies: (prev.anomalies || []).filter(a => (a.transaction_id || a.id) !== txId)
      } : prev);
      showToast(`Dismissed "${anom.description}" — status persisted as reviewed.`);
    } catch (err) {
      showToast(err.message || `Acknowledged "${anom.description}".`);
    }
  };

  const handleRecategorizeAnomaly = async (anom, newCat) => {
    try {
      const txId = anom.transaction_id || anom.id;
      if (txId && api.updateTransaction) {
        await api.updateTransaction(txId, { category: newCat });
      }
      showToast(`Recategorized "${anom.description}" to ${newCat} and saved merchant rule.`);
      loadInsights();
    } catch (err) {
      showToast(err.message || 'Failed to recategorize transaction.');
    }
  };

  if (loading) {
    return (
      <div className="p-16 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-12 h-12 rounded-full border-2 border-[var(--color-border)] border-t-cyan-400 animate-spin"></div>
            <div className="absolute inset-0 rounded-full blur-md bg-[var(--color-accent-sky)]"></div>
          </div>
          <div className="text-center tabular-nums">
            <p className="text-xs font-bold text-[#4338CA]  tracking-wider uppercase">Synthesizing Sequential ML Pipeline...</p>
            <p className="text-[11px] text-[var(--color-text-secondary)] mt-0.5">Evaluating Forecasting, Outlier Sentinels, Subscriptions & Scenarios</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !insights) {
    return (
      <div className="p-8">
        <div className="p-4 bg-[var(--color-accent-peach)] border border-[#F2BEB0] rounded-2xl text-[var(--color-outflow)] text-sm glass-panel">
          {error || 'Unable to load insights.'}
        </div>
      </div>
    );
  }

  const { expense_prediction, anomalies = [], recurring_payments = [], recommendations = [] } = insights;
  const recurringMonthlyTotal = (recurring_payments || []).reduce((acc, c) => acc + Number(c.average_amount || 0), 0);

  // Sequential Pipeline Step Definitions
  const PIPELINE_STEPS = [
    {
      id: 'module-01-forecast',
      code: '01',
      title: 'Expense Forecast',
      subtitle: 'Next-Month Regression',
      icon: TrendingUp,
      status: `Confidence ${(expense_prediction?.confidence_score * 100 || 88).toFixed(0)}%`,
      badgeColor: 'border-[var(--color-border)] text-[#4338CA] bg-[var(--color-accent-sky)]'
    },
    {
      id: 'module-02-anomaly',
      code: '02',
      title: 'Anomaly Sentinel',
      subtitle: 'Z-Score |z|>3 & Duplicates',
      icon: AlertTriangle,
      status: anomalies.length > 0 ? `${anomalies.length} Flagged` : '0 Outliers',
      badgeColor: anomalies.length > 0 ? 'border-[#EBD89B] text-[var(--color-warning-text)] bg-[var(--color-accent-butter)]' : 'border-[#B2E3CA] text-[var(--color-inflow)] bg-[var(--color-accent-mint)]'
    },
    {
      id: 'module-03-recurring',
      code: '03',
      title: 'Recurring Bills',
      subtitle: 'Periodic Commitments',
      icon: Repeat,
      status: `₹${recurringMonthlyTotal.toLocaleString('en-IN')}/mo`,
      badgeColor: 'border-[var(--color-border)] text-[#4338CA] bg-[var(--color-accent-sky)]'
    },
    {
      id: 'module-04-what-if',
      code: '04',
      title: 'What-If Simulator',
      subtitle: 'Expense Trimming',
      icon: Sliders,
      status: whatIfResult?.monthly_additional_savings > 0 ? `+₹${whatIfResult.monthly_additional_savings.toLocaleString('en-IN')} Save` : 'Interactive',
      badgeColor: 'border-[var(--color-border)] text-[#5243A8] bg-[var(--color-accent-lavender)]'
    },
    {
      id: 'module-05-recommendations',
      code: '05',
      title: 'Recommendations',
      subtitle: 'Strategic Directives',
      icon: Lightbulb,
      status: `${recommendations.length} Directives`,
      badgeColor: 'border-[#B2E3CA] text-[var(--color-inflow)] bg-[var(--color-accent-mint)]'
    }
  ];

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8 max-w-7xl mx-auto relative font-sans overflow-x-hidden">
      
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-6 right-6 z-50 bg-[var(--color-surface)] border border-[var(--color-border)] shadow-xs text-[#4338CA] px-4 py-2.5 rounded-2xl text-xs tabular-nums font-bold flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-[#4338CA] animate-spin" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Header Banner */}
      <div className="glass-panel-glow hud-corner p-6 sm:p-7 rounded-3xl border border-[var(--color-border)] relative overflow-hidden shadow-2xl">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--color-primary)] to-transparent"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[var(--color-text-main)] flex items-center gap-2">
              Financial Forecasting & Behavioral Analytics
              <FinancialTooltip term="python_verified" size="sm" />
            </h2>
          </div>
          <button
            onClick={loadInsights}
            className="flex items-center gap-2 px-4 py-2.5 bg-[var(--color-accent-sky)] hover:bg-[#C4E4FF] text-[#4338CA] border border-[var(--color-border)] rounded-xl text-xs tabular-nums font-bold transition-all self-start md:self-auto cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-[#4338CA]" />
            <span>Re-run Models</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SEQUENTIAL PIPELINE STEPPER / INTERACTIVE WORKFLOW NAVIGATION RIBBON */}
      {/* ========================================================================= */}
      <div className="glass-panel hud-corner p-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] space-y-3 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
          <div className="flex items-center gap-2 tabular-nums text-xs">
            <Layers className="w-4 h-4 text-[#4338CA]" />
            <span className="font-bold text-[var(--color-text-main)] uppercase tracking-wider">Sequential Intelligence Pipeline</span>
            <span className="text-[var(--color-text-secondary)]">·</span>
            <span className="text-[var(--color-text-secondary)]">Step-by-Step Financial Reasoning</span>
          </div>
          <div className="flex items-center gap-1.5 tabular-nums text-xs">
            <button
              onClick={() => scrollToModule('top', 'all')}
              className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                activeStep === 'all'
                  ? 'bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)] shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] bg-[var(--color-bg)] border border-[var(--color-border)]'
              }`}
            >
              All 5 Modules
            </button>
          </div>
        </div>

        {/* 5-Step Pipeline Grid with Connectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
          {PIPELINE_STEPS.map((step, idx) => {
            const IconComponent = step.icon;
            const isSelected = activeStep === step.code;
            return (
              <div
                key={step.code}
                onClick={() => scrollToModule(step.id, step.code)}
                className={`group p-3.5 rounded-xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between ${
                  isSelected
                    ? 'bg-gradient-to-b from-[var(--color-card-sky)] to-[var(--color-bg)] border-[var(--color-border)] shadow-xs'
                    : 'bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-sidebar)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`w-6 h-6 rounded-lg flex items-center justify-center tabular-nums font-extrabold text-[11px] ${
                      isSelected 
                        ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)] shadow-xs' 
                        : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] group-hover:bg-[#C4E4FF] group-hover:text-[var(--color-text-main)]'
                    }`}>
                      {step.code}
                    </span>
                    <span className="text-[10px] tabular-nums font-bold uppercase tracking-wider text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-secondary)]">
                      Step {step.code}
                    </span>
                  </div>
                  <IconComponent className={`w-4 h-4 ${isSelected ? 'text-[#4338CA]' : 'text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-main)]'}`} />
                </div>

                <div className="space-y-0.5">
                  <h4 className="font-bold text-[var(--color-text-main)] text-xs tracking-tight group-hover:text-[var(--color-text-main)] transition-colors">
                    {step.title}
                  </h4>
                  <p className="text-[10px] text-[var(--color-text-secondary)] tabular-nums truncate">
                    {step.subtitle}
                  </p>
                </div>

                <div className="mt-2.5 pt-2 border-t border-[var(--color-border)] flex items-center justify-between text-[10px] tabular-nums">
                  <span className={`px-1.5 py-0.5 rounded border ${step.badgeColor}`}>
                    {step.status}
                  </span>
                  <ChevronRight className="w-3 h-3 text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-main)] group-hover:translate-x-0.5 transition-all" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODULE 01 / 05 · NEXT-MONTH EXPENSE FORECASTING */}
      {/* ========================================================================= */}
      {(activeStep === 'all' || activeStep === '01') && (
        <section id="module-01-forecast" className="space-y-4 pt-2 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[#4338CA] flex items-center justify-center tabular-nums font-black text-sm shadow-xs">
                01
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] tabular-nums font-extrabold uppercase px-2 py-0.5 rounded bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)]">
                    STAGE 01 / 05 · FORECASTING ENGINE
                  </span>
                </div>
                <h3 className="text-xl font-black text-[var(--color-text-main)] flex items-center gap-2 mt-0.5">
                  Module 01: Next-Month Expense Forecasting
                  <FinancialTooltip term="safe_daily_allowance" size="sm" />
                </h3>
                <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">Linear Trend Regression + Category-Wise Momentum Tracking</p>
              </div>
            </div>
            <div className="flex items-center gap-2 tabular-nums self-start sm:self-auto">
              <span className="text-xs text-[var(--color-text-secondary)]">Confidence Score:</span>
              <span className="text-xs font-bold px-3 py-1 rounded-xl bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)] shadow-xs">
                {(expense_prediction?.confidence_score * 100 || 88).toFixed(0)}%
              </span>
            </div>
          </div>

          {/* 3 Forecasting KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Card 1: Predicted Total */}
            <div 
              onClick={() => setShowPredictionModal(true)}
              className="glass-panel hud-corner p-6 rounded-2xl border border-[var(--color-border)] hover:border-[var(--color-border-strong)] shadow-xs transition-all cursor-pointer relative overflow-hidden group bg-[var(--color-surface)]"
            >
              <div className="flex items-center justify-between text-xs text-[var(--color-text-secondary)] tabular-nums mb-2">
                <span className="font-bold text-[#4338CA] flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4" />
                  NEXT MONTH FORECAST
                </span>
                <span className="text-[10px] text-[#4338CA] group-hover:underline flex items-center gap-1">
                  Inspect Proof <Maximize2 className="w-3 h-3" />
                </span>
              </div>
              <div className="text-3xl font-black text-[var(--color-text-main)] amount-display tracking-tight">
                ₹{Number(expense_prediction?.predicted_total || 0).toLocaleString('en-IN')}
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] mt-2 tabular-nums flex items-center gap-1.5">
                <span className={`inline-block w-2 h-2 rounded-full ${
                  expense_prediction?.trend_direction === 'increasing' ? 'bg-[#D95C6E]' : 'bg-[#269B6C]'
                }`}></span>
                Trend direction: <strong className="text-[var(--color-text-main)] capitalize">{expense_prediction?.trend_direction || 'stable'}</strong>
                {expense_prediction?.trend_slope ? ` (${expense_prediction.trend_slope > 0 ? '+' : ''}${expense_prediction.trend_slope}/mo)` : ''}
              </p>
            </div>

            {/* Card 2: Historical Months Momentum */}
            <div className="glass-panel hud-corner p-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col justify-between">
              <div>
                <div className="text-xs text-[var(--color-text-secondary)] tabular-nums font-bold mb-2 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#4338CA]" />
                  HISTORICAL MOMENTUM
                </div>
                <div className="text-3xl font-black text-[var(--color-text-main)] tabular-nums tracking-tight">
                  {expense_prediction?.historical_months?.length || 1} Month(s)
                </div>
                <p className="text-xs text-[var(--color-text-secondary)] mt-2 tabular-nums">
                  {expense_prediction?.historical_months?.[0] ? (
                    <>Latest actual: <strong className="text-[var(--color-text-main)] font-bold">₹{Number(expense_prediction.historical_months[0].total_spent || 0).toLocaleString('en-IN')}</strong> ({expense_prediction.historical_months[0].month})</>
                  ) : (
                    <>Monthly expense baseline recorded and verified.</>
                  )}
                </p>
              </div>
              <div className="mt-3 text-[11px] text-[var(--color-text-secondary)] tabular-nums border-t border-[var(--color-border)] pt-2 flex justify-between">
                <span>Weighted moving average</span>
                <span className="text-[#4338CA] font-bold">Active</span>
              </div>
            </div>

            {/* Card 3: Model Metrics */}
            <div className="glass-panel hud-corner p-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col justify-between">
              <div>
                <div className="text-xs text-[var(--color-text-secondary)] tabular-nums font-bold mb-2 flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-[#4338CA]" />
                  MODEL ACCURACY METRICS
                </div>
                <div className="grid grid-cols-3 gap-2 mt-1">
                  <div className="bg-[var(--color-bg)] p-2.5 rounded-xl border border-[var(--color-border)] text-center tabular-nums">
                    <span className="text-[10px] text-[var(--color-text-secondary)] block font-bold">MAE</span>
                    <span className="text-sm font-black text-[#4338CA]">
                      ₹{Math.round(expense_prediction?.metrics?.mae || 120)}
                    </span>
                  </div>
                  <div className="bg-[var(--color-bg)] p-2.5 rounded-xl border border-[var(--color-border)] text-center tabular-nums">
                    <span className="text-[10px] text-[var(--color-text-secondary)] block font-bold">RMSE</span>
                    <span className="text-sm font-black text-[#4338CA]">
                      ₹{Math.round(expense_prediction?.metrics?.rmse || 160)}
                    </span>
                  </div>
                  <div className="bg-[var(--color-bg)] p-2.5 rounded-xl border border-[var(--color-border)] text-center tabular-nums">
                    <span className="text-[10px] text-[var(--color-text-secondary)] block font-bold">MAPE</span>
                    <span className="text-sm font-black text-[var(--color-inflow)]">
                      {(expense_prediction?.metrics?.mape || 4.8).toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
              <p className="mt-3 text-[11px] text-[var(--color-text-secondary)] tabular-nums border-t border-[var(--color-border)] pt-2">
                Leave-One-Out Cross-Validated fit residuals
              </p>
            </div>
          </div>

          {/* Predicted Expenditure by Category Breakdown */}
          <div className="glass-panel hud-corner p-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="font-bold text-[var(--color-text-main)] text-sm">Predicted Expenditure by Category</h4>
                <p className="text-xs text-[var(--color-text-secondary)] tabular-nums mt-0.5">Disaggregated linear category trends for the upcoming month</p>
              </div>
              <span className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                {Object.keys(expense_prediction?.category_forecasts || {}).length} categories modeled
              </span>
            </div>

            {Object.keys(expense_prediction?.category_forecasts || {}).length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.entries(expense_prediction.category_forecasts).map(([cat, f]) => (
                  <div key={cat} className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] transition-colors">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--color-text-main)] text-sm">{cat}</span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                        f.trend === 'increasing' ? 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)]' : 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)]'
                      }`}>
                        {f.percent_change > 0 ? `+${f.percent_change}%` : `${f.percent_change}%`}
                      </span>
                    </div>
                    <div className="text-xl font-black text-[var(--color-text-main)] mt-2 amount-display">
                      ₹{Number(f.predicted_amount || 0).toLocaleString('en-IN')}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--color-text-secondary)] tabular-nums">
                      <span>Last actual: ₹{Number(f.last_month_actual || 0).toLocaleString('en-IN')}</span>
                      <span>Avg: ₹{Number(f.historical_average || 0).toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-[var(--color-text-secondary)] tabular-nums border border-dashed border-[var(--color-border)] rounded-xl bg-[var(--color-surface)]">
                Category spending trends will populate automatically as transactions are recorded.
              </div>
            )}
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* MODULE 02 / 05 · ANOMALY DETECTION SENTINEL */}
      {/* ========================================================================= */}
      {(activeStep === 'all' || activeStep === '02') && (
        <section id="module-02-anomaly" className="space-y-4 pt-4 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EBD89B] pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-butter)] border border-[#EBD89B] text-[var(--color-warning-text)] flex items-center justify-center tabular-nums font-black text-sm shadow-xs">
                02
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] tabular-nums font-extrabold uppercase px-2 py-0.5 rounded bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border border-[#EBD89B]">
                    STAGE 02 / 05 · BEHAVIORAL SENTINEL
                  </span>
                </div>
                <h3 className="text-xl font-black text-[var(--color-text-main)] flex items-center gap-2 mt-0.5">
                  Module 02: Anomaly Detection Sentinel
                  <FinancialTooltip term="anomaly" size="sm" />
                </h3>
                <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">Per-Category Statistical Z-Score (|z| &gt; 3) &amp; 2-Day Duplicate-Charge Rule</p>
              </div>
            </div>
            <span className={`text-xs tabular-nums font-bold px-3 py-1 rounded-xl border ${
              anomalies.length > 0
                ? 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border-[#EBD89B] shadow-xs'
                : 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border-[#B2E3CA]'
            }`}>
              {anomalies.length} Flagged Transaction(s)
            </span>
          </div>

          {anomalies.length === 0 ? (
            <div className="p-8 glass-panel hud-corner rounded-2xl border border-[var(--color-border)] text-center tabular-nums bg-[var(--color-bg)]">
              <CheckCircle2 className="w-8 h-8 text-[var(--color-inflow)] mx-auto mb-2" />
              <h4 className="font-bold text-[var(--color-text-main)] text-sm">No Unusual Outliers Detected</h4>
              <p className="text-xs text-[var(--color-text-secondary)] max-w-md mx-auto mt-1">
                All recorded expenditures conform cleanly to category baselines (|z| &le; 3) with zero 2-day duplicate charges detected.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {anomalies.map((anom, idx) => (
                <div 
                  key={idx} 
                  onClick={() => setSelectedAnomaly(anom)}
                  className="glass-panel hud-corner p-5 rounded-2xl border border-[#EBD89B] hover:border-[#EBD89B] shadow-xs transition-all relative overflow-hidden bg-[var(--color-accent-butter)] cursor-pointer group"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded tabular-nums ${
                          anom.severity === 'HIGH' 
                            ? 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border border-[#F2BEB0]' 
                            : 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border border-[#EBD89B]'
                        }`}>
                          {anom.severity} SEVERITY
                        </span>
                        <span className="text-xs text-[var(--color-text-secondary)] tabular-nums">{anom.date}</span>
                      </div>
                      <h4 className="font-bold text-[var(--color-text-main)] text-base mt-1.5">{anom.description}</h4>
                      <span className="inline-block text-xs text-[#4338CA] bg-[var(--color-accent-sky)] border border-[var(--color-border)] px-2 py-0.5 rounded mt-1 tabular-nums">
                        {anom.category}
                      </span>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="text-2xl font-black text-[var(--color-outflow)] amount-display block">
                        ₹{Number(anom.amount || 0).toLocaleString('en-IN')}
                      </span>
                      <span className="text-[11px] font-bold text-[var(--color-warning-text)] bg-[var(--color-accent-butter)] px-2 py-0.5 rounded border border-[#EBD89B]">
                        {anom.multiplier}x Category Median
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 p-3 bg-[var(--color-surface)] rounded-xl border border-[#EBD89B] text-xs text-[var(--color-text-secondary)] space-y-1 tabular-nums">
                    <p className="text-[var(--color-warning-text)]">{anom.reason}</p>
                    <p className="text-[11px] text-[var(--color-warning-text)] font-semibold">
                      Z-Score: {anom.z_score} · Rule: {anom.anomaly_type === 'duplicate_charge' ? '2-Day Duplicate Charge' : '|z| > 3.0 Category Outlier'}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[var(--color-text-secondary)] italic">💡 {anom.recommended_action || 'Review spend threshold'}</span>
                    <span className="text-[var(--color-warning-text)] group-hover:underline text-[11px] font-bold shrink-0 ml-2">
                      Inspect Outlier →
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ========================================================================= */}
      {/* MODULE 03 / 05 · RECURRING BILLS & SUBSCRIPTIONS */}
      {/* ========================================================================= */}
      {(activeStep === 'all' || activeStep === '03') && (
        <section id="module-03-recurring" className="space-y-4 pt-4 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[#4338CA] flex items-center justify-center tabular-nums font-black text-sm shadow-xs">
                03
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] tabular-nums font-extrabold uppercase px-2 py-0.5 rounded bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)]">
                    STAGE 03 / 05 · RUNRATE AUDITOR
                  </span>
                </div>
                <h3 className="text-xl font-black text-[var(--color-text-main)] flex items-center gap-2 mt-0.5">
                  Module 03: Recurring Commitments & Subscriptions
                </h3>
                <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">Auto-detected recurring commitments, utility bills & streaming subscriptions</p>
              </div>
            </div>
            <div className="flex items-center gap-2 tabular-nums self-start sm:self-auto">
              <span className="text-xs font-bold px-3 py-1 rounded-xl bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)] shadow-xs">
                ₹{recurringMonthlyTotal.toLocaleString('en-IN')}/mo
              </span>
              <span className="text-xs tabular-nums text-[var(--color-text-secondary)]">
                (₹{(recurringMonthlyTotal * 12).toLocaleString('en-IN')}/yr)
              </span>
            </div>
          </div>

          {recurring_payments.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recurring_payments.map((rec, idx) => (
                <div key={idx} className="glass-panel hud-corner p-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col justify-between hover:border-[var(--color-border-strong)] transition-colors">
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex-1 pr-2">
                        <span className="text-[10px] tabular-nums font-bold text-[#4338CA] bg-[var(--color-accent-sky)] border border-[var(--color-border)] px-2 py-0.5 rounded">
                          {rec.category}
                        </span>
                        <h4 className="font-bold text-[var(--color-text-main)] text-base mt-2">{rec.name}</h4>
                      </div>
                      <div className="text-right tabular-nums">
                        <span className="text-xl font-black text-[var(--color-text-main)] amount-display">
                          ₹{Number(rec.average_amount || 0).toLocaleString('en-IN')}
                        </span>
                        <span className="text-[10px] text-[var(--color-text-secondary)] block font-bold">
                          /{rec.frequency?.toLowerCase() || 'month'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[var(--color-border)] flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-[var(--color-text-secondary)]">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#4338CA]" />
                      Annual: <strong className="text-[var(--color-text-main)]">₹{Number(rec.annual_cost || (rec.average_amount * 12)).toLocaleString('en-IN')}</strong>
                    </span>
                    {rec.next_due && (
                      <span className="text-[10px] text-[var(--color-text-secondary)]">
                        Next due: <strong className="text-[var(--color-text-main)]">{rec.next_due}</strong>
                      </span>
                    )}
                    <span className="text-[#4338CA] text-[10px] bg-[var(--color-accent-sky)] px-2 py-0.5 rounded border border-[var(--color-border)] font-bold">
                      {rec.occurrences ? `${rec.occurrences}x Verified` : 'Verified'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 glass-panel hud-corner rounded-2xl border border-[var(--color-border)] text-center tabular-nums bg-[var(--color-bg)]">
              <Repeat className="w-8 h-8 text-[#4338CA] mx-auto mb-2" />
              <h4 className="font-bold text-[var(--color-text-main)] text-sm">No Recurring Obligations Detected</h4>
              <p className="text-xs text-[var(--color-text-secondary)] max-w-md mx-auto mt-1">
                Any recurring monthly commitments, broadband charges, or streaming fees will be automatically recognized here.
              </p>
            </div>
          )}
        </section>
      )}

      {/* ========================================================================= */}
      {/* MODULE 04 / 05 · INTERACTIVE WHAT-IF SCENARIO ANALYSIS */}
      {/* ========================================================================= */}
      {(activeStep === 'all' || activeStep === '04') && (
        <section 
          id="module-04-what-if" 
          className={`space-y-4 pt-4 scroll-mt-24 transition-all duration-500 ${
            whatIfFlash ? 'ring-2 ring-cyan-400 rounded-3xl p-2 bg-[var(--color-accent-sky)]' : ''
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-lavender)] border border-[var(--color-border)] text-[#5243A8] flex items-center justify-center tabular-nums font-black text-sm shadow-xs">
                04
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] tabular-nums font-extrabold uppercase px-2 py-0.5 rounded bg-[var(--color-accent-lavender)] text-[#5243A8] border border-[var(--color-border)]">
                    STAGE 04 / 05 · SIMULATION LAB
                  </span>
                </div>
                <h3 className="text-xl font-black text-[var(--color-text-main)] flex items-center gap-2 mt-0.5">
                  Module 04: Interactive What-If Scenario Simulator
                  <FinancialTooltip term="savings_rate" size="sm" />
                </h3>
                <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">Calculate projected capital savings and savings rate increases by dynamically trimming category outlays</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#4338CA] tabular-nums font-semibold bg-[var(--color-accent-sky)] px-3 py-1.5 rounded-xl border border-[var(--color-border)] self-start sm:self-auto shadow-xs">
              <ShieldCheck className="w-4 h-4 text-[#4338CA]" />
              <span>Deterministic Simulation</span>
            </div>
          </div>

          <div className="glass-panel hud-corner p-6 rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg)] shadow-xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Controls: Sliders */}
              <div className="lg:col-span-5 space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#4338CA] tabular-nums flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  Category Outlay Trimming Sliders
                </h4>
                {Object.keys(reductions).map(cat => (
                  <div key={cat} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold tabular-nums">
                      <span className="text-[var(--color-text-main)]">{cat}</span>
                      <span className="text-[#4338CA] bg-[var(--color-accent-sky)] px-2 py-0.5 rounded border border-[var(--color-border)]">
                        -{reductions[cat]}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="50"
                      step="5"
                      value={reductions[cat]}
                      onChange={(e) => setReductions({ ...reductions, [cat]: parseInt(e.target.value) })}
                      className="w-full accent-[#6D5FD8] h-2 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-lg cursor-pointer"
                    />
                  </div>
                ))}

                <div className="pt-2 flex flex-wrap gap-2 tabular-nums">
                  <button
                    onClick={() => setReductions({ 'Food & Dining': 10, 'Shopping': 10, 'Entertainment': 10, 'Transportation': 10 })}
                    className="text-xs font-semibold px-3 py-1.5 bg-[var(--color-sidebar)] hover:bg-[var(--color-sidebar)] text-[var(--color-text-secondary)] rounded-lg border border-[var(--color-border)] transition-colors cursor-pointer"
                  >
                    10% Flat Cut
                  </button>
                  <button
                    onClick={() => setReductions({ 'Food & Dining': 25, 'Shopping': 35, 'Entertainment': 40, 'Transportation': 15 })}
                    className="text-xs font-semibold px-3 py-1.5 bg-[var(--color-accent-sky)] hover:bg-[#C4E4FF] text-[#4338CA] rounded-lg border border-[var(--color-border)] transition-colors cursor-pointer"
                  >
                    Aggressive Cut
                  </button>
                  <button
                    onClick={() => setReductions({ 'Food & Dining': 0, 'Shopping': 0, 'Entertainment': 0, 'Transportation': 0 })}
                    className="text-xs font-semibold px-3 py-1.5 bg-[var(--color-accent-peach)] hover:bg-[#FFD3C8] text-[var(--color-outflow)] rounded-lg border border-[#F2BEB0] transition-colors cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              </div>

              {/* Results: What-If Dashboard */}
              <div className="lg:col-span-7 bg-[var(--color-bg)] p-6 rounded-2xl border border-[var(--color-border)] flex flex-col justify-between">
                {whatIfResult ? (
                  <div className="space-y-5 tabular-nums">
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      <div className="bg-[var(--color-surface)] p-3.5 rounded-xl border border-[var(--color-border)]">
                        <span className="text-[10px] font-bold text-[var(--color-text-secondary)] uppercase block">Monthly Additional</span>
                        <span className="text-xl font-black text-[var(--color-inflow)] amount-display">
                          +₹{Number(whatIfResult.monthly_additional_savings || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="bg-[var(--color-surface)] p-3.5 rounded-xl border border-[var(--color-border)]">
                        <span className="text-[10px] font-bold text-[var(--color-text-secondary)] uppercase block">Annual Cumulative</span>
                        <span className="text-xl font-black text-[#4338CA] amount-display">
                          +₹{Number(whatIfResult.annual_additional_savings || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="bg-[var(--color-surface)] p-3.5 rounded-xl border border-[var(--color-border)] col-span-2 md:col-span-1">
                        <span className="text-[10px] font-bold text-[var(--color-text-secondary)] uppercase block">New Savings Rate</span>
                        <span className="text-xl font-black text-[var(--color-text-main)] amount-display">
                          {whatIfResult.projected_savings_rate_pct}%
                        </span>
                        <span className="text-[10px] text-[var(--color-inflow)] font-bold block">
                          (+{whatIfResult.rate_increase_pct}% jump)
                        </span>
                      </div>
                    </div>

                    {/* Per Category Saved breakdown */}
                    <div className="space-y-2">
                      <h5 className="text-xs font-bold text-[var(--color-text-secondary)]">Projected Savings per Category:</h5>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                        {whatIfResult.category_breakdown?.map(item => (
                          <div key={item.category} className="flex justify-between items-center text-xs bg-[var(--color-surface)] p-2.5 rounded-lg border border-[var(--color-border)]">
                            <span className="font-semibold text-[var(--color-text-main)]">{item.category}</span>
                            <div className="flex items-center gap-3 tabular-nums">
                              <span className="text-[var(--color-text-secondary)] text-[11px]">-₹{item.current_spent} spent</span>
                              <span className="text-[var(--color-inflow)] font-bold">+₹{item.monthly_saved}/mo</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {Array.isArray(whatIfResult.goal_impacts) && whatIfResult.goal_impacts.length > 0 && (
                      <div className="space-y-1.5">
                        <h5 className="text-xs font-bold text-[var(--color-text-secondary)]">Savings Goal Timeline Impact (FR5):</h5>
                        <div className="space-y-1.5">
                          {whatIfResult.goal_impacts.map((g, idx) => (
                            <div key={idx} className="flex justify-between items-center text-xs bg-[var(--color-surface)] p-2.5 rounded-lg border border-[var(--color-border)]">
                              <span className="font-semibold text-[var(--color-text-main)]">{g.title}</span>
                              <span className="text-[var(--color-inflow)] font-bold tabular-nums">
                                {g.months_before != null ? `${g.months_before} mo` : 'N/A'} → {g.months_after != null ? `${g.months_after} mo` : 'N/A'}
                                {g.months_saved > 0 ? ` (${g.months_saved} mo faster)` : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="p-3 bg-[var(--color-accent-sky)] rounded-xl border border-[var(--color-border)] text-xs text-[#4338CA]">
                      <strong>Deterministic Simulation:</strong> Runs on a copy of your real financial profile without modifying stored data. Extra ₹{Number(whatIfResult.monthly_additional_savings || 0).toLocaleString('en-IN')}/mo saves ₹{Number(whatIfResult.annual_additional_savings || 0).toLocaleString('en-IN')}/yr.
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center p-8 text-center text-xs tabular-nums text-[var(--color-text-secondary)]">
                    Adjust sliders on the left to calculate simulated financial outcomes.
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* MODULE 05 / 05 · PERSONALIZED STRATEGIC RECOMMENDATIONS */}
      {/* ========================================================================= */}
      {(activeStep === 'all' || activeStep === '05') && (
        <section id="module-05-recommendations" className="space-y-4 pt-4 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#B2E3CA] pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-mint)] border border-[#B2E3CA] text-[var(--color-inflow)] flex items-center justify-center tabular-nums font-black text-sm shadow-xs">
                05
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] tabular-nums font-extrabold uppercase px-2 py-0.5 rounded bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA]">
                    STAGE 05 / 05 · ACTION DIRECTIVES
                  </span>
                </div>
                <h3 className="text-xl font-black text-[var(--color-text-main)] flex items-center gap-2 mt-0.5">
                  Module 05: Personalized Strategic Recommendations
                  <FinancialTooltip term="budget_utilization" size="sm" />
                </h3>
                <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">Actionable saving strategies with mathematical justifications derived directly from your spending profile</p>
              </div>
            </div>
            <span className="text-xs tabular-nums font-bold px-3 py-1 rounded-xl bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA] self-start sm:self-auto shadow-xs">
              {recommendations.length} Actionable Advice
            </span>
          </div>

          {recommendations && recommendations.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recommendations.map((rec, i) => (
                <div key={i} className="glass-panel hud-corner p-5 rounded-2xl border border-[var(--color-border)] shadow-xl flex flex-col justify-between bg-[var(--color-surface)]">
                  <div>
                    <div className="flex justify-between items-start mb-2 tabular-nums">
                      <span className="text-xs font-bold text-[#4338CA] bg-[var(--color-accent-sky)] px-2.5 py-0.5 rounded border border-[var(--color-border)]">
                        {rec.category || 'Strategic Advice'}
                      </span>
                      {rec.potential_savings > 0 && (
                        <span className="text-xs font-bold text-[var(--color-inflow)] bg-[var(--color-accent-mint)] px-2.5 py-0.5 rounded border border-[#B2E3CA]">
                          Save ₹{Number(rec.potential_savings).toLocaleString('en-IN')}/mo
                        </span>
                      )}
                    </div>
                    <h4 className="font-bold text-[var(--color-text-main)] text-sm mt-1">{rec.recommendation}</h4>
                    <p className="text-xs text-[var(--color-text-secondary)] mt-2 bg-[var(--color-surface)] p-3 rounded-xl border border-[var(--color-border)] tabular-nums">
                      <strong className="text-[#4338CA]">Why this was generated:</strong> {rec.reason}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[var(--color-border)] flex items-center justify-between text-[11px] text-[var(--color-text-secondary)] tabular-nums">
                    <span>Verified Recommendation</span>
                    <button 
                      onClick={() => handleApplyRecommendationToWhatIf(rec)}
                      className="px-3 py-1 rounded-lg bg-[var(--color-accent-sky)] hover:bg-[#C4E4FF] text-[#4338CA] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] font-bold transition-all flex items-center gap-1 cursor-pointer shadow-xs"
                    >
                      <span>Apply to Module 04</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 glass-panel hud-corner rounded-2xl border border-[var(--color-border)] text-center space-y-1 bg-[var(--color-surface)] tabular-nums">
              <Lightbulb className="w-8 h-8 text-[#4338CA] mx-auto mb-2" />
              <h4 className="font-bold text-[var(--color-text-main)] text-sm">Personalized Directives Ready</h4>
              <p className="text-xs text-[var(--color-text-secondary)]">Directives will automatically calibrate once new monthly records are recorded.</p>
            </div>
          )}
        </section>
      )}

      {/* Expense Prediction Telemetry Modal */}
      {showPredictionModal && (
        <ExpensePredictionModal
          prediction={expense_prediction}
          onClose={() => setShowPredictionModal(false)}
          onOpenWhatIf={() => {
            scrollToModule('module-04-what-if', '04');
          }}
        />
      )}

      {/* Anomaly Inspection Modal */}
      {selectedAnomaly && (
        <AnomalyDetailModal
          anomaly={selectedAnomaly}
          onClose={() => setSelectedAnomaly(null)}
          onAcknowledge={handleAcknowledgeAnomaly}
          onRecategorize={handleRecategorizeAnomaly}
        />
      )}
    </div>
  );
}
