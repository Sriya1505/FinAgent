import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  Crown, 
  Sparkles, 
  Zap, 
  ShieldCheck, 
  ChevronRight, 
  Award,
  Layers,
  Star
} from 'lucide-react';
import FinnyMascot from '../FinnyMascot';

const EVOLUTION_TIERS = [
  {
    tier: 1,
    level_req: 1,
    name: "Apprentice Finny",
    title: "Novice Saver",
    description: "Energetic baby companion learning the basics of tracking transactions and avoiding small leaks.",
    aura: "border-[var(--color-border)] shadow-xs",
    bg: "from-[var(--color-card-sky)] via-[var(--color-bg)] to-[var(--color-bg)]",
    perk: "+5% bonus XP on daily check-ins",
    mascotState: "happy"
  },
  {
    tier: 2,
    level_req: 2,
    name: "Smart Scout Finny",
    title: "Disciplined Buyer",
    description: "Equipped with golden goggles to detect unnecessary impulsive outlays across daily receipts.",
    aura: "border-[var(--color-border)] shadow-xs",
    bg: "from-[var(--color-card-sky)] via-[var(--color-bg)] to-[var(--color-bg)]",
    perk: "Unlocks daily expense detective radar",
    mascotState: "thinking"
  },
  {
    tier: 3,
    level_req: 3,
    name: "Budget Ranger Finny",
    title: "Category Scout",
    description: "Wields a holographic category barrier, defending your monthly limits against budget breaches.",
    aura: "border-[#B2E3CA] shadow-xs",
    bg: "from-[var(--color-card-mint)] via-[var(--color-bg)] to-[var(--color-bg)]",
    perk: "+10% XP on weekly budget quests",
    mascotState: "proud"
  },
  {
    tier: 4,
    level_req: 4,
    name: "Star Alchemist Finny",
    title: "Wealth Builder",
    description: "Transmutes impulsive desires into guaranteed long-term emergency fund compounding.",
    aura: "border-[#EBD89B] shadow-xs",
    bg: "from-[var(--color-card-butter)] via-[var(--color-bg)] to-[var(--color-bg)]",
    perk: "Unlocks Mystery Treasure Box XP boost",
    mascotState: "star_eyes"
  },
  {
    tier: 5,
    level_req: 5,
    name: "Shadow Ninja Finny",
    title: "Ledger Master",
    description: "Silently slices through hidden subscription traps, recurring bank charges, and inflation.",
    aura: "border-[var(--color-border)] shadow-xs",
    bg: "from-[var(--color-card-lavender)] via-[var(--color-bg)] to-[var(--color-bg)]",
    perk: "+15% damage bonus in monthly Boss Battles",
    mascotState: "cool"
  },
  {
    tier: 6,
    level_req: 6,
    name: "Cyber Master Finny",
    title: "Capital Commander",
    description: "A high-tech neural advisor with quantum mathematical insight and zero arithmetic hallucination.",
    aura: "border-fuchsia-400/60 shadow-xs",
    bg: "from-fuchsia-950/40 via-[var(--color-bg)] to-[var(--color-bg)]",
    perk: "Double spin rewards on weekends",
    mascotState: "celebrating"
  },
  {
    tier: 7,
    level_req: 7,
    name: "Neon Warlord Finny",
    title: "Financial Strategist",
    description: "Armed with dual balance blades, commanding multiple cashflows and banishing debt.",
    aura: "border-[#F2BEB0] shadow-xs",
    bg: "from-[var(--color-card-peach)] via-[var(--color-bg)] to-[var(--color-bg)]",
    perk: "Grants 1 streak freeze protection per month",
    mascotState: "love"
  },
  {
    tier: 8,
    level_req: 8,
    name: "Ascended Financial Legend",
    title: "Ascended Sovereign",
    description: "The ultimate financial deity. Complete autonomy, peace of mind, and generational prosperity.",
    aura: "border-[#EBD89B] shadow-xs",
    bg: "from-[var(--color-card-butter)] via-[var(--color-bg)] to-[var(--color-bg)]",
    perk: "Permanent 2x multiplier on all challenge rewards",
    mascotState: "party"
  }
];

export default function FinnyEvolutionModal({ 
  isOpen, 
  onClose, 
  currentLevel = 1,
  currentXP = 0 
}) {
  if (!isOpen) return null;

  const currentTier = EVOLUTION_TIERS[Math.min(EVOLUTION_TIERS.length - 1, Math.max(0, currentLevel - 1))];

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-[var(--color-surface)] rounded-3xl max-w-4xl w-full border border-[var(--color-border)] shadow-xs overflow-hidden relative hud-corner tabular-nums flex flex-col max-h-[90vh]"
      >
        {/* Accent Top Bar */}
        <div className="h-1.5 bg-gradient-to-r from-[#D6ECFF] via-[#C9C2FF] to-[#FFF1C9] shadow-xs"></div>

        {/* Modal Header */}
        <div className="p-6 pb-4 border-b border-[var(--color-border)] flex items-center justify-between bg-[var(--color-bg)] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[var(--color-accent-lavender)] border border-[var(--color-border)] text-[#5243A8] flex items-center justify-center shadow-xs">
              <Crown className="w-5 h-5 text-[#5243A8]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-[var(--color-text-main)] text-lg tracking-tight font-sans">
                  Finny Mascot Evolution Matrix
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] tabular-nums font-bold bg-[var(--color-accent-lavender)] text-[#5243A8] border border-[var(--color-border)]">
                  TIER {currentTier.tier} / 8
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                Level up your financial discipline to evolve Finny's appearance, aura & superpowers!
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

        {/* Body Content */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1 pr-3">
          {/* Active Evolution Hero Showcase */}
          <div className={`p-6 sm:p-8 rounded-3xl border bg-gradient-to-br ${currentTier.bg} ${currentTier.aura} relative overflow-hidden flex flex-col md:flex-row items-center gap-6 text-center md:text-left`}>
            <div className="relative shrink-0">
              <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-[var(--color-bg)] border border-[var(--color-border)] flex items-center justify-center relative shadow-2xl">
                <div className="scale-125">
                  <FinnyMascot state={currentTier.mascotState} size="lg" interactive={true} />
                </div>
              </div>
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full text-[10px] font-bold bg-[var(--color-accent-butter)] text-[var(--color-text-main)] border border-[#EBD89B] shadow-md">
                CURRENT
              </span>
            </div>

            <div className="space-y-2 flex-1">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase bg-[var(--color-sidebar)] text-[#4338CA] border border-[var(--color-border)]">
                  Level {currentLevel} Requirement Met
                </span>
                <span className="text-[var(--color-warning-text)] text-xs font-bold flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400" />
                  {currentTier.title}
                </span>
              </div>
              <h2 className="text-2xl font-black text-[var(--color-text-main)] font-sans tracking-tight">
                {currentTier.name}
              </h2>
              <p className="text-xs text-[var(--color-text-main)] font-sans leading-relaxed">
                {currentTier.description}
              </p>
              <div className="pt-2 flex items-center gap-2 text-xs text-[var(--color-inflow)] font-bold">
                <Zap className="w-4 h-4 text-[var(--color-inflow)] shrink-0" />
                <span>Unlocked Superpower: {currentTier.perk}</span>
              </div>
            </div>
          </div>

          {/* Evolution Progression Ladder (8 Tiers) */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#4338CA]" />
              Evolution Tree (Levels 1 - 8)
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {EVOLUTION_TIERS.map((tier) => {
                const isCurrent = tier.tier === currentTier.tier;
                const isUnlocked = currentLevel >= tier.level_req;

                return (
                  <div
                    key={tier.tier}
                    className={`p-4 rounded-2xl border transition-all relative flex flex-col justify-between ${
                      isCurrent
                        ? 'bg-[var(--color-accent-sky)] border-[var(--color-border)] shadow-xs ring-2 ring-cyan-400/30'
                        : isUnlocked
                        ? 'bg-[var(--color-bg)] border-[#B2E3CA]'
                        : 'bg-[var(--color-bg)] border-[var(--color-border)] opacity-60'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold text-[var(--color-text-secondary)]">
                          Tier {tier.tier}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                          isCurrent 
                            ? 'bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)]' 
                            : isUnlocked 
                            ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)]' 
                            : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)]'
                        }`}>
                          {isCurrent ? 'ACTIVE' : isUnlocked ? 'UNLOCKED' : `REQ. LV.${tier.level_req}`}
                        </span>
                      </div>

                      <h5 className="font-bold text-[var(--color-text-main)] text-xs mb-1 font-sans">{tier.name}</h5>
                      <p className="text-[10px] text-[var(--color-text-secondary)] font-sans line-clamp-2 mb-2">
                        {tier.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[var(--color-border)] text-[10px] text-[var(--color-text-secondary)] flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-[#4338CA] shrink-0" />
                      <span className="truncate">{tier.perk}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-[var(--color-bg)] border-t border-[var(--color-border)] flex items-center justify-between text-xs text-[var(--color-text-secondary)] px-6 shrink-0">
          <span>Current Progress: <strong>{currentXP} XP</strong></span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] text-[var(--color-text-main)] font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
          >
            Back to Adventure
          </button>
        </div>
      </motion.div>
    </div>
  );
}
