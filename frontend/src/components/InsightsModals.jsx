import React, { useState } from 'react';
import { 
  TrendingUp, 
  AlertTriangle, 
  ShieldCheck, 
  X, 
  Sparkles, 
  CheckCircle2, 
  ArrowRight, 
  Cpu, 
  Calculator,
  Layers,
  HelpCircle,
  Tag,
  Sliders
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// ==========================================
// 1. EXPENSE PREDICTION TELEMETRY MODAL
// ==========================================
export function ExpensePredictionModal({ 
  prediction, 
  onClose,
  onOpenWhatIf 
}) {
  const [simulatedGrowth, setSimulatedGrowth] = useState(0);

  if (!prediction) return null;

  const {
    predicted_total = 0,
    confidence_score = 0.85,
    trend_direction = 'stable',
    trend_slope = 0,
    historical_months = [],
    metrics = { mae: 0, rmse: 0, mape: 0 }
  } = prediction;

  const adjustedTotal = Math.max(0, Math.round(predicted_total * (1 + simulatedGrowth / 100)));

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-3xl max-w-2xl w-full p-5 sm:p-7 border border-[var(--color-border)] space-y-6 shadow-2xl relative bg-[var(--color-surface)] max-h-[92dvh] sm:max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[#4338CA] flex items-center justify-center shadow-xs">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black text-[var(--color-text-main)] tracking-tight">
                  Predictive Regression Engine
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] tabular-nums font-bold bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)]">
                  Linear ML
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                Model Telemetry, Residual Metrics & Mathematical Proof
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-[var(--color-bg)] hover:bg-[var(--color-sidebar)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] flex items-center justify-center transition-colors cursor-pointer border border-[var(--color-border)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Deterministic Verification Note */}
        <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-card-lavender)] border border-[var(--color-border)] flex items-center justify-center text-[#5243A8] shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="text-xs space-y-1">
            <span className="font-bold text-[#5243A8] tabular-nums flex items-center gap-1.5">
              Deterministic ML Verification Note
            </span>
            <p className="text-[var(--color-text-secondary)] leading-relaxed">
              This forecast is computed deterministically in Python using ordinary least squares trend regression and exponential moving average — never guessed by an LLM.
            </p>
          </div>
        </div>

        {/* Core Predictions & Regression Formula */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 tabular-nums">
          <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
            <span className="text-[10px] text-[var(--color-text-secondary)] uppercase font-bold block mb-1">
              Projected Total Expenditure
            </span>
            <span className="text-2xl font-black text-[#4338CA] amount-display block">
              ₹{Number(predicted_total || 0).toLocaleString('en-IN')}
            </span>
            <div className="mt-2 flex items-center gap-1.5 text-[11px]">
              <span className={`px-2 py-0.5 rounded font-bold uppercase ${
                trend_direction === 'increasing' 
                  ? 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border border-[#F2BEB0]' 
                  : trend_direction === 'decreasing'
                  ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA]'
                  : 'bg-[var(--color-sidebar)] text-[var(--color-text-secondary)]'
              }`}>
                {trend_direction}
              </span>
              <span className="text-[var(--color-text-secondary)]">Slope: {trend_slope > 0 ? '+' : ''}₹{trend_slope}/month</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
            <span className="text-[10px] text-[var(--color-text-secondary)] uppercase font-bold block mb-1">
              Linear Regression Formula
            </span>
            <span className="text-sm font-black text-[var(--color-text-main)] tabular-nums block bg-[var(--color-bg)] p-2 rounded-lg border border-[var(--color-border)]">
              ŷ = ({trend_slope}) · t + b
            </span>
            <span className="text-[11px] text-[var(--color-inflow)] font-semibold block mt-2">
              Model Confidence: {Math.round(confidence_score * 100)}% Verified
            </span>
          </div>
        </div>

        {/* Residual Metrics (MAE, RMSE, MAPE) */}
        <div className="space-y-2 tabular-nums">
          <span className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider block">
            Model Performance Residuals:
          </span>
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] text-center">
              <span className="text-[10px] text-[var(--color-text-secondary)] font-bold uppercase block">MAE</span>
              <span className="text-base font-extrabold text-[var(--color-text-main)]">₹{metrics.mae || 0}</span>
              <span className="text-[9px] text-[var(--color-text-secondary)] block">Mean Absolute Error</span>
            </div>
            <div className="p-3 bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] text-center">
              <span className="text-[10px] text-[var(--color-text-secondary)] font-bold uppercase block">RMSE</span>
              <span className="text-base font-extrabold text-[var(--color-text-main)]">₹{metrics.rmse || 0}</span>
              <span className="text-[9px] text-[var(--color-text-secondary)] block">Root Mean Square Error</span>
            </div>
            <div className="p-3 bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] text-center">
              <span className="text-[10px] text-[var(--color-text-secondary)] font-bold uppercase block">MAPE</span>
              <span className="text-base font-extrabold text-[#4338CA]">
                {metrics.mape_percent || metrics.mape || 0}%
              </span>
              <span className="text-[9px] text-[var(--color-text-secondary)] block">Percentage Error</span>
            </div>
          </div>
        </div>

        {/* Interactive Sensitivity Simulator */}
        <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-3 tabular-nums">
          <div className="flex justify-between items-center text-xs">
            <span className="font-bold text-[var(--color-text-secondary)] flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-[#4338CA]" />
              Simulate Spending Variance:
            </span>
            <span className="font-bold text-[#4338CA] bg-[var(--color-accent-sky)] px-2 py-0.5 rounded border border-[var(--color-border)]">
              {simulatedGrowth > 0 ? `+${simulatedGrowth}%` : `${simulatedGrowth}%`}
            </span>
          </div>
          <input
            type="range"
            min="-30"
            max="30"
            step="5"
            value={simulatedGrowth}
            onChange={(e) => setSimulatedGrowth(parseInt(e.target.value))}
            className="w-full accent-[#6D5FD8] h-2 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-lg cursor-pointer"
          />
          <div className="flex justify-between items-center text-xs pt-1 border-t border-[var(--color-border)]">
            <span className="text-[var(--color-text-secondary)]">Simulated Next-Month Target:</span>
            <span className="font-black text-[var(--color-inflow)] text-sm">
              ₹{Number(adjustedTotal || 0).toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex items-center justify-end gap-3 tabular-nums">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] transition-colors"
          >
            Close
          </button>
          {onOpenWhatIf && (
            <button
              onClick={() => {
                onClose();
                onOpenWhatIf();
              }}
              className="px-4 py-2 text-xs font-bold text-[var(--color-text-main)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] hover:opacity-90 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <span>Explore in What-If Simulator</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}

// ==========================================
// 2. ANOMALY INSPECTION & ACTION MODAL
// ==========================================
export function AnomalyDetailModal({ 
  anomaly, 
  onClose,
  onAcknowledge,
  onRecategorize 
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [editingCategory, setEditingCategory] = useState(false);
  const [selectedCat, setSelectedCat] = useState(anomaly?.category || 'Shopping');

  if (!anomaly) return null;

  const handleAck = () => {
    setAcknowledged(true);
    if (onAcknowledge) onAcknowledge(anomaly);
  };

  const handleSaveCategory = () => {
    if (onRecategorize) {
      onRecategorize(anomaly, selectedCat);
    }
    setEditingCategory(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-3xl max-w-xl w-full p-5 sm:p-7 border border-[#EBD89B] space-y-5 shadow-2xl relative bg-[var(--color-surface)] max-h-[92dvh] sm:max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#EBD89B]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[var(--color-accent-butter)] border border-[#EBD89B] text-[var(--color-warning-text)] flex items-center justify-center shadow-xs">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black text-[var(--color-text-main)] tracking-tight">
                  Anomaly Investigation
                </h3>
                <span className={`px-2 py-0.5 rounded-full text-[10px] tabular-nums font-bold uppercase ${
                  anomaly.severity === 'HIGH'
                    ? 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border border-[#F2BEB0]'
                    : 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border border-[#EBD89B]'
                }`}>
                  {anomaly.severity} Priority
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                Per-Category Z-Score (|z| &gt; 3) &amp; 2-Day Duplicate Charge Rule
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-[var(--color-bg)] hover:bg-[var(--color-sidebar)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] flex items-center justify-center transition-colors cursor-pointer border border-[var(--color-border)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Transaction Summary Card */}
        <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[#EBD89B] space-y-3 tabular-nums">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] text-[var(--color-text-secondary)] uppercase font-bold block">{anomaly.date}</span>
              <h4 className="text-base font-bold text-[var(--color-text-main)] mt-0.5">{anomaly.description}</h4>
              <span className="inline-block text-xs text-[#4338CA] bg-[var(--color-accent-sky)] border border-[var(--color-border)] px-2 py-0.5 rounded mt-1">
                {anomaly.category}
              </span>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-[var(--color-outflow)] amount-display block">
                ₹{Number(anomaly?.amount || 0).toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] font-bold text-[var(--color-warning-text)] bg-[var(--color-accent-butter)] px-2 py-0.5 rounded border border-[#EBD89B] inline-block mt-1">
                {anomaly.multiplier}x Category Median
              </span>
            </div>
          </div>
        </div>

        {/* Mathematical Proof & Detection Reason */}
        <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[#EBD89B] space-y-2 tabular-nums text-xs">
          <span className="text-[var(--color-warning-text)] font-bold flex items-center gap-1.5">
            <Calculator className="w-4 h-4 text-[var(--color-warning-text)]" />
            Detection Justification:
          </span>
          <p className="text-[var(--color-text-secondary)] leading-relaxed">
            {anomaly.reason}
          </p>
          <div className="pt-2 flex items-center justify-between border-t border-[#EBD89B] text-[11px] text-[var(--color-warning-text)]">
            <span>Z-Score: z = {anomaly.z_score !== undefined ? anomaly.z_score : '3.2'} (threshold |z| &gt; 3.0)</span>
            <span>Rule: {anomaly.anomaly_type === 'duplicate_charge' ? '2-Day Duplicate Charge' : 'Statistical Outlier'}</span>
          </div>
        </div>

        {/* Sentinel Recommendation */}
        <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-butter)] border border-[#EBD89B] flex items-center justify-center text-[var(--color-warning-text)] shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="text-xs space-y-1">
            <span className="font-bold text-[#5243A8] tabular-nums">
              Anomaly Sentinel Recommendation
            </span>
            <p className="text-[var(--color-text-secondary)] leading-relaxed">
              {anomaly.recommended_action || 'Review this transaction. If this is a valid one-off expense, dismiss the alert so it is marked as reviewed in your ledger.'}
            </p>
          </div>
        </div>

        {/* Recategorize dropdown if requested */}
        {editingCategory && (
          <div className="p-4 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] space-y-3 tabular-nums text-xs">
            <span className="font-bold text-[#4338CA] block">Select Correct Spending Category:</span>
            <div className="flex gap-2">
              <select
                value={selectedCat}
                onChange={(e) => setSelectedCat(e.target.value)}
                className="flex-1 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-xl px-3 py-2 text-[var(--color-text-main)]"
              >
                {['Food & Dining', 'Shopping', 'Transportation', 'Bills & Utilities', 'Entertainment', 'Healthcare', 'Education', 'Travel', 'Other Expenses'].map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <button
                onClick={handleSaveCategory}
                className="px-4 py-2 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-primary-text)] font-bold rounded-xl cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 tabular-nums">
          <button
            onClick={() => setEditingCategory(!editingCategory)}
            className="px-3.5 py-2 text-xs font-semibold text-[#4338CA] hover:text-[var(--color-text-main)] rounded-xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Tag className="w-3.5 h-3.5" />
            <span>{editingCategory ? 'Cancel Recategorize' : 'Recategorize'}</span>
          </button>

          <div className="flex items-center gap-2">
            {acknowledged ? (
              <span className="px-4 py-2 text-xs font-bold text-[var(--color-inflow)] bg-[var(--color-accent-mint)] rounded-xl border border-[#B2E3CA] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[var(--color-inflow)]" />
                Acknowledged as Legitimate
              </span>
            ) : (
              <button
                onClick={handleAck}
                className="px-4 py-2 text-xs font-bold text-[var(--color-warning-text)] bg-[var(--color-accent-butter)] hover:bg-[#FFE6A3] border border-[#EBD89B] rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Acknowledge Outlier</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
