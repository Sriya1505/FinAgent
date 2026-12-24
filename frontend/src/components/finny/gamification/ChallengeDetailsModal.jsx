import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  Target, 
  Sparkles, 
  Clock, 
  Calendar, 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  Pause, 
  Play, 
  Trash2, 
  Receipt, 
  ArrowRight,
  Award,
  Zap,
  Info
} from 'lucide-react';
import FinnyMascot from '../FinnyMascot';

export default function ChallengeDetailsModal({ 
  isOpen, 
  challenge, 
  onClose, 
  onEnroll, 
  onAction, 
  onClaim 
}) {
  const [showAbandonConfirm, setShowAbandonConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!isOpen || !challenge) return null;

  const {
    id,
    title,
    category,
    description,
    difficulty,
    status = 'available',
    duration_days = 1,
    target_value = 0,
    current_val = 0,
    remaining_val = 0,
    progress_pct = 0,
    reward_xp = 50,
    reward_badge,
    finny_advice,
    finny_message,
    finny_state = 'happy',
    start_date,
    end_date,
    related_transactions = [],
    icon = '🎯'
  } = challenge;

  const isCompleted = progress_pct >= 100;
  const isActive = status === 'active';
  const isPaused = status === 'paused';
  const isClaimed = status === 'claimed';

  const handleEnrollClick = async () => {
    setLoading(true);
    try {
      await onEnroll(id);
    } finally {
      setLoading(false);
    }
  };

  const handleActionClick = async (action) => {
    setLoading(true);
    try {
      await onAction(id, action);
      if (action === 'abandon') {
        setShowAbandonConfirm(false);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClaimClick = async () => {
    setLoading(true);
    try {
      await onClaim(id);
    } finally {
      setLoading(false);
    }
  };

  const getDifficultyColor = (diff) => {
    switch (diff?.toLowerCase()) {
      case 'easy': return 'bg-[var(--color-accent-sky)] text-[#4338CA] border-[var(--color-border)]';
      case 'medium': return 'bg-[var(--color-accent-sky)] text-[#4338CA] border-[var(--color-border)]';
      case 'hard': return 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border-[#EBD89B]';
      case 'expert': return 'bg-[var(--color-accent-lavender)] text-[#5243A8] border-[var(--color-border)]';
      case 'legendary': return 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border-[#F2BEB0] shadow-xs';
      default: return 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] border-[var(--color-border)]';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-[var(--color-surface)] rounded-3xl max-w-2xl w-full border border-[var(--color-border)] shadow-xs overflow-hidden relative hud-corner tabular-nums flex flex-col max-h-[90vh]"
      >
        {/* Glow Accent Top Bar */}
        <div className={`h-1.5 shadow-xs ${
          isCompleted 
            ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)]' 
            : isActive 
            ? 'bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] text-[#4338CA]' 
            : 'bg-[var(--color-border)] text-[var(--color-text-secondary)]'
        }`}></div>

        {/* Modal Header */}
        <div className="p-6 pb-4 border-b border-[var(--color-border)] flex items-start justify-between bg-[var(--color-bg)] shrink-0">
          <div className="flex items-start gap-3">
            <div className="text-3xl p-2.5 rounded-2xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] flex items-center justify-center shadow-md">
              {icon}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)]">
                  {category} QUEST
                </span>
                <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border ${getDifficultyColor(difficulty)}`}>
                  {difficulty}
                </span>
                <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                  isClaimed 
                    ? 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border border-[#EBD89B]' 
                    : isCompleted 
                    ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA]' 
                    : isActive 
                    ? 'bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)]' 
                    : isPaused 
                    ? 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border border-[#EBD89B]' 
                    : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] border border-[var(--color-border)]'
                }`}>
                  {isClaimed ? 'CLAIMED ✓' : isCompleted ? 'READY TO CLAIM' : isActive ? 'IN PROGRESS' : isPaused ? 'PAUSED' : 'AVAILABLE'}
                </span>
              </div>
              <h3 className="font-extrabold text-[var(--color-text-main)] text-lg tracking-tight font-sans">
                {title}
              </h3>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-xl text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-sidebar)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1 pr-3">
          {/* Challenge Description */}
          <p className="text-sm text-[var(--color-text-secondary)] font-sans leading-relaxed">
            {description}
          </p>

          {/* Finny Mascot Reaction Strip */}
          <div className="p-3.5 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] flex items-center gap-3.5 relative shadow-inner">
            <div className="shrink-0">
              <FinnyMascot state={finny_state} size="sm" interactive={false} />
            </div>
            <div className="space-y-0.5 flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-[var(--color-text-main)] flex items-center gap-1 font-sans">
                  Finny's Advice
                  <span className="w-1.5 h-1.5 rounded-full bg-[#7B6FE0] animate-pulse"></span>
                </span>
                <span className="text-[10px] text-[#5243A8]">Live Reaction</span>
              </div>
              <p className="text-xs text-[var(--color-text-main)] font-sans leading-snug">
                {finny_message || finny_advice}
              </p>
            </div>
          </div>

          {/* Target & Dynamic Progress Metrics */}
          <div className="p-4 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--color-text-secondary)] font-bold uppercase tracking-wider">
                Ledger Progress
              </span>
              <span className={`font-black text-sm ${isCompleted ? 'text-[var(--color-inflow)]' : 'text-[#4338CA]'}`}>
                {progress_pct}% Completed
              </span>
            </div>

            {/* Glowing Progress Bar */}
            <div className="w-full h-3 bg-[#28254A]/35 rounded-full overflow-hidden p-0.5 border border-[var(--color-border)]">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, progress_pct)}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className={`h-full rounded-full transition-all ${
                  isCompleted 
                    ? 'bg-[#269B6C] shadow-xs' 
                    : 'bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] shadow-xs'
                }`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 text-xs border-t border-[var(--color-border)]">
              <div>
                <span className="text-[10px] text-[var(--color-text-secondary)] block uppercase">Target Horizon</span>
                <span className="text-[var(--color-text-main)] font-bold">{Number(target_value || 0) > 0 ? `₹${Number(target_value || 0).toLocaleString('en-IN')}` : 'Full Discipline'}</span>
              </div>
              <div>
                <span className="text-[10px] text-[var(--color-text-secondary)] block uppercase">Remaining Requirement</span>
                <span className="text-[#4338CA] font-bold">{Number(remaining_val || 0) > 0 ? `₹${Number(remaining_val || 0).toLocaleString('en-IN')}` : '0 (Goal Met!)'}</span>
              </div>
            </div>
          </div>

          {/* Challenge Specifications Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
              <span className="text-[10px] text-[var(--color-text-secondary)] block uppercase">Duration</span>
              <strong className="text-[var(--color-text-main)] flex items-center gap-1 mt-0.5">
                <Clock className="w-3.5 h-3.5 text-[#4338CA]" />
                {duration_days} Day{duration_days > 1 ? 's' : ''}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
              <span className="text-[10px] text-[var(--color-text-secondary)] block uppercase">Reward XP</span>
              <strong className="text-[#5243A8] flex items-center gap-1 mt-0.5">
                <Zap className="w-3.5 h-3.5 text-[#5243A8]" />
                +{reward_xp} XP
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
              <span className="text-[10px] text-[var(--color-text-secondary)] block uppercase">Start Date</span>
              <strong className="text-[var(--color-text-main)] mt-0.5 block truncate">
                {start_date || 'Today'}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
              <span className="text-[10px] text-[var(--color-text-secondary)] block uppercase">End Date</span>
              <strong className="text-[var(--color-text-main)] mt-0.5 block truncate">
                {end_date || 'Ongoing'}
              </strong>
            </div>
          </div>

          {/* Related Ledger Transactions Breakdown */}
          {related_transactions.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--color-text-secondary)]">
                <span className="font-bold uppercase flex items-center gap-1.5">
                  <Receipt className="w-3.5 h-3.5 text-[#4338CA]" />
                  Related Ledger Records ({related_transactions.length})
                </span>
                <span className="text-[10px] text-[#4338CA]">Verified Python Math</span>
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {related_transactions.map((t, idx) => (
                  <div 
                    key={idx}
                    className="p-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-[var(--color-text-main)] text-xs truncate max-w-[240px] font-sans">
                        {t.description}
                      </p>
                      <span className="text-[10px] text-[var(--color-text-secondary)]">{t.date} · {t.category}</span>
                    </div>
                    <span className={`font-bold ${t.type === 'expense' ? 'text-[var(--color-outflow)]' : 'text-[var(--color-inflow)]'}`}>
                      {t.type === 'expense' ? '-' : '+'}₹{(t.amount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Abandon Confirmation Prompt */}
          <AnimatePresence>
            {showAbandonConfirm && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="p-4 rounded-2xl bg-[var(--color-accent-peach)] border border-[#F2BEB0] text-xs space-y-2.5"
              >
                <div className="flex items-center gap-2 text-[var(--color-outflow)] font-bold">
                  <AlertTriangle className="w-4 h-4 text-[var(--color-outflow)] shrink-0" />
                  <span>Abandon this active challenge?</span>
                </div>
                <p className="text-[var(--color-text-secondary)] leading-relaxed font-sans text-xs">
                  Your current progress will be archived and this quest will return to the available catalog. You can restart anytime.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => handleActionClick('abandon')}
                    className="px-3.5 py-1.5 bg-[var(--color-accent-peach)] hover:bg-[#FFD3C8] text-[var(--color-outflow)] border border-[#F2BEB0] font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    Yes, Abandon Quest
                  </button>
                  <button
                    onClick={() => setShowAbandonConfirm(false)}
                    className="px-3.5 py-1.5 bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] rounded-lg transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Modal Action Footer */}
        <div className="p-4 bg-[var(--color-bg)] border-t border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3 px-6 shrink-0">
          <div className="flex items-center gap-2">
            {isActive && !isCompleted && (
              <>
                <button
                  onClick={() => handleActionClick('pause')}
                  className="px-3 py-2 bg-[var(--color-bg)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] text-[#4338CA] text-xs rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </button>
                <button
                  onClick={() => setShowAbandonConfirm(true)}
                  className="px-3 py-2 bg-[var(--color-accent-peach)] border border-[#F2BEB0] hover:border-[#F2BEB0] text-[var(--color-outflow)] text-xs rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Abandon</span>
                </button>
              </>
            )}

            {isPaused && (
              <button
                onClick={() => handleActionClick('resume')}
                className="px-3.5 py-2 bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[#4338CA] text-xs rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Resume Quest</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] text-xs rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>

            {isCompleted && !isClaimed ? (
              <button
                disabled={loading}
                onClick={handleClaimClick}
                className="px-6 py-2.5 bg-[var(--color-accent-butter)] hover:bg-[#FFE6A3] border border-[#EBD89B] text-[var(--color-text-main)] font-black text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 fill-[var(--color-text-main)]" />
                <span>Claim Reward (+{reward_xp} XP)</span>
              </button>
            ) : status === 'available' ? (
              <button
                disabled={loading}
                onClick={handleEnrollClick}
                className="px-6 py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] hover:opacity-95 text-[var(--color-text-main)] font-black text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-[var(--color-text-main)]" />
                <span>Accept Challenge</span>
              </button>
            ) : null}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
