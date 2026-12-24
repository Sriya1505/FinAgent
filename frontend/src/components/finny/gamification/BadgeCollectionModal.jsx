import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  Award, 
  Sparkles, 
  Star, 
  Lock, 
  CheckCircle2, 
  Calendar,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';

export default function BadgeCollectionModal({ 
  isOpen, 
  onClose, 
  badges = [] 
}) {
  const [selectedBadge, setSelectedBadge] = useState(null);

  if (!isOpen) return null;

  const safeBadges = Array.isArray(badges) ? badges : (badges?.badges || []);
  const unlockedCount = safeBadges.filter(b => b.is_unlocked).length;

  const getRarityBadge = (rarity) => {
    switch (rarity?.toLowerCase()) {
      case 'common': return 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] border-[var(--color-border)]';
      case 'rare': return 'bg-[var(--color-accent-sky)] text-[#4338CA] border-[var(--color-border)]';
      case 'epic': return 'bg-[var(--color-accent-lavender)] text-[#5243A8] border-[var(--color-border)] shadow-xs';
      case 'legendary': return 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border-[#EBD89B] shadow-xs';
      default: return 'bg-[var(--color-bg)] text-[var(--color-text-secondary)]';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-[var(--color-surface)] rounded-3xl max-w-4xl w-full border border-[#EBD89B] shadow-xs overflow-hidden relative hud-corner tabular-nums flex flex-col max-h-[90vh]"
      >
        {/* Accent Top Bar */}
        <div className="h-1.5 bg-gradient-to-r from-[#FFF1C9] via-[#C9C2FF] to-[#D6ECFF] shadow-xs"></div>

        {/* Modal Header */}
        <div className="p-6 pb-4 border-b border-[var(--color-border)] flex items-center justify-between bg-[var(--color-bg)] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[var(--color-accent-butter)] border border-[#EBD89B] text-[var(--color-warning-text)] flex items-center justify-center shadow-xs">
              <Award className="w-5 h-5 text-[var(--color-warning-text)]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-[var(--color-text-main)] text-lg tracking-tight font-sans">
                  Finny Badge Showcase
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] tabular-nums font-bold bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border border-[#EBD89B]">
                  {unlockedCount} / {safeBadges.length} UNLOCKED
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                Exclusive collectible trophies earned through verified financial discipline.
              </p>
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
        <div className="p-6 space-y-6 overflow-y-auto flex-1 pr-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {safeBadges.map((badge) => {
              const isUnlocked = badge.is_unlocked;
              return (
                <motion.div
                  key={badge.key}
                  whileHover={{ y: -3, scale: 1.02 }}
                  onClick={() => setSelectedBadge(badge)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer relative flex flex-col justify-between text-center overflow-hidden group ${
                    isUnlocked
                      ? 'bg-[var(--color-card-lavender)] border-[#EBD89B] shadow-xs ring-1 ring-amber-400/20'
                      : 'bg-[var(--color-bg)] border-[var(--color-border)] opacity-60 hover:opacity-90'
                  }`}
                >
                  {/* Holographic Top Glow if unlocked */}
                  {isUnlocked && (
                    <div className="absolute inset-0 bg-gradient-to-tr from-[#FFF1C9]/40 via-transparent to-[#C9C2FF]/35 opacity-50 group-hover:opacity-100 transition-opacity pointer-events-none"></div>
                  )}

                  <div>
                    <div className="flex items-center justify-between text-[9px] mb-2 font-bold uppercase">
                      <span className={`px-1.5 py-0.2 rounded border ${getRarityBadge(badge.rarity)}`}>
                        {badge.rarity}
                      </span>
                      {isUnlocked && <Star className="w-3 h-3 text-[var(--color-warning-text)] fill-amber-400" />}
                    </div>

                    <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] flex items-center justify-center text-3xl mb-2 shadow-inner group-hover:scale-110 transition-transform">
                      {isUnlocked ? badge.icon : '🔒'}
                    </div>

                    <h5 className="font-bold text-[var(--color-text-main)] text-xs mb-1 font-sans truncate">
                      {badge.title}
                    </h5>
                    <p className="text-[10px] text-[var(--color-text-secondary)] font-sans line-clamp-2 leading-tight">
                      {badge.description}
                    </p>
                  </div>

                  <div className="pt-2 mt-2 border-t border-[var(--color-border)] text-[9px]">
                    <span className={isUnlocked ? 'text-[var(--color-warning-text)] font-bold' : 'text-[var(--color-text-secondary)]'}>
                      {isUnlocked ? 'UNLOCKED' : 'LOCKED'}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Selected Badge Inspector Panel */}
          {selectedBadge && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-5 rounded-2xl bg-[var(--color-bg)] border border-[#EBD89B] relative space-y-2 text-xs"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{selectedBadge.icon}</span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-extrabold text-[var(--color-text-main)] text-sm font-sans">{selectedBadge.title}</h4>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase border ${getRarityBadge(selectedBadge.rarity)}`}>
                        {selectedBadge.rarity} TIER
                      </span>
                    </div>
                    <span className="text-[var(--color-text-secondary)] text-[10px]">
                      {selectedBadge.is_unlocked ? `Unlocked on ${selectedBadge.earned_at?.split('T')[0] || 'Ledger Mission'}` : 'Locked Quest Reward'}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedBadge(null)}
                  className="p-1 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[var(--color-text-main)] font-sans text-xs">
                {selectedBadge.description}
              </p>
              <div className="pt-2 border-t border-[var(--color-border)] text-[11px] text-[var(--color-warning-text)] font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[var(--color-warning-text)] shrink-0" />
                <span>Criteria: {selectedBadge.unlock_desc || 'Fulfill challenge conditions in active ledger.'}</span>
              </div>
            </motion.div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-[var(--color-bg)] border-t border-[var(--color-border)] flex items-center justify-between text-xs text-[var(--color-text-secondary)] px-6 shrink-0">
          <span>Badge Mastery: <strong>{Math.round((unlockedCount / badges.length) * 100)}%</strong></span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-[var(--color-bg)] border border-[#EBD89B] text-[var(--color-warning-text)] font-bold text-xs rounded-xl hover:bg-[var(--color-sidebar)] transition-all cursor-pointer"
          >
            Close Collection
          </button>
        </div>
      </motion.div>
    </div>
  );
}
