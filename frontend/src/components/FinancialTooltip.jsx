import React, { useState } from 'react';
import { HelpCircle, Info, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const FINANCIAL_DEFINITIONS = {
  inflow: {
    title: 'Monthly Inflow',
    definition: 'Total monetary funds credited to your account this month (salaries, dividends, reimbursements).',
    tip: 'Note: Tracking inflow helps ensure fixed obligations stay aligned with your zero-based budget.'
  },
  outflow: {
    title: 'Monthly Outflow',
    definition: 'The aggregate sum of all expenditures, bill payments, and debit charges recorded this month.',
    tip: 'Note: Reviewing outflow by category highlights where discretionary cuts raise your savings rate.'
  },
  current_balance: {
    title: 'Current Balance',
    definition: 'Net lifetime cash position derived deterministically by subtracting total expenses from total income.',
    tip: 'Note: Calculated directly in Python code with zero LLM arithmetic.'
  },
  savings_rate: {
    title: 'Savings Rate',
    definition: 'The proportion of your monthly income that is saved: (Inflow - Outflow) / Inflow * 100.',
    tip: 'Note: Higher savings rates accelerate goal completion under (G − S)/m.'
  },
  safe_daily_allowance: {
    title: 'Safe Daily Allowance',
    definition: 'The maximum amount you can spend each day without exceeding your allocated monthly budget: Remaining Cushion / Days Left.',
    tip: 'Note: Staying under this allowance keeps your month within your planned budget.'
  },
  budget_utilization: {
    title: 'Budget Utilization',
    definition: 'The percentage of your total allocated budget limit that has been consumed so far.',
    tip: 'Note: Categories crossing 80% trigger an early budget warning.'
  },
  anomaly: {
    title: 'Anomaly Detection',
    definition: 'Transactions flagged by per-category Z-score (|z| > 3) or the 2-day duplicate charge rule.',
    tip: 'Note: Inspect flagged charges to catch unusual spikes or accidental duplicate payments.'
  },
  python_verified: {
    title: 'Verified Financial Engine',
    definition: 'Financial calculations are executed using verified deterministic arithmetic engines with strict IEEE 754 precision, ensuring zero LLM hallucination.',
    tip: 'Note: Deterministic Python code computes every figure; the Explainer Agent words it and Guardrails verify 100% of numbers.'
  }
};

export default function FinancialTooltip({ term, children, className = '' }) {
  const [isOpen, setIsOpen] = useState(false);
  const info = FINANCIAL_DEFINITIONS[term] || {
    title: 'Financial Metric',
    definition: 'A key indicator of your personal cashflow and budget efficiency.',
    tip: 'Note: Computed directly from your stored transaction ledger.'
  };

  return (
    <span 
      className={`relative inline-flex items-center gap-1 cursor-pointer group ${className}`}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onClick={(e) => {
        e.stopPropagation();
        setIsOpen(prev => !prev);
      }}
    >
      <span className="border-b border-dotted border-[var(--color-border)] hover:border-[var(--color-border-strong)] transition-colors">
        {children}
      </span>
      <Info className="w-3 h-3 text-[#4338CA] group-hover:text-[var(--color-text-main)] transition-colors shrink-0" />

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 5, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 5, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 bg-[var(--color-surface)] backdrop-blur-xl border border-[var(--color-border)] rounded-2xl shadow-sm text-left z-50 pointer-events-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#7B6FE0] animate-pulse"></span>
              <h5 className="font-bold text-[var(--color-text-main)] text-xs">{info.title}</h5>
            </div>
            <p className="text-[11px] text-[var(--color-text-secondary)] leading-relaxed mb-2 font-sans">
              {info.definition}
            </p>
            <div className="p-2 rounded-xl bg-[var(--color-card-lavender)] border border-[var(--color-border)] text-[10px] text-[#5243A8] flex items-start gap-1.5">
              <Sparkles className="w-3 h-3 text-[#4338CA] shrink-0 mt-0.5" />
              <span>{info.tip}</span>
            </div>
            {/* Tooltip Downward Arrow Tail */}
            <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-[var(--color-surface)] border-r border-b border-[var(--color-border)] transform rotate-45"></div>
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
}

export { FinancialTooltip };

