import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Compass, 
  MapPin, 
  Lock, 
  CheckCircle2, 
  Sparkles, 
  ChevronRight, 
  ShieldCheck, 
  X, 
  Award,
  Zap,
  Layers,
  Crown
} from 'lucide-react';
import FinnyMascot from '../FinnyMascot';

export default function FinnyAdventureMap({ 
  mapNodes = [], 
  currentLevel = 1, 
  currentNodeIndex = 0,
  onNodeSelect 
}) {
  const [selectedNode, setSelectedNode] = useState(null);

  return (
    <div className="glass-panel-glow hud-corner p-6 sm:p-7 rounded-3xl border border-[var(--color-border)] space-y-6 bg-[var(--color-surface)] relative overflow-hidden shadow-2xl">
      {/* Background Top Aura */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-[var(--color-accent-sky)] rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-[var(--color-accent-lavender)] rounded-full blur-3xl pointer-events-none"></div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-border)] relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[#4338CA] flex items-center justify-center shadow-xs">
            <Compass className="w-6 h-6 text-[#4338CA]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-[var(--color-text-main)] text-lg tracking-tight">
                Finny's Financial Adventure Map
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] tabular-nums font-bold bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)] animate-pulse">
                WORLD QUEST
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)] tabular-nums mt-0.5">
              Conquer financial challenges to advance Finny from the Savings Shore to the Financial Freedom Sanctuary!
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs tabular-nums bg-[var(--color-bg)] px-3.5 py-2 rounded-2xl border border-[var(--color-border)]">
          <span className="text-[var(--color-text-secondary)]">Current Station:</span>
          <strong className="text-[#4338CA] font-bold">
            {mapNodes[Math.min(mapNodes.length - 1, currentLevel - 1)]?.name || 'Savings Shore'}
          </strong>
        </div>
      </div>

      {/* Visual Adventure Map Path */}
      <div className="relative py-8 px-4 sm:px-8 bg-[var(--color-bg)] rounded-3xl border border-[var(--color-border)] shadow-inner overflow-x-auto">
        {/* Connecting Neon Path Line */}
        <div className="absolute top-1/2 left-10 right-10 h-1.5 -translate-y-1/2 bg-[var(--color-bg)] rounded-full hidden md:block">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(100, ((currentLevel - 1) / (mapNodes.length - 1)) * 100)}%` }}
            transition={{ duration: 1.2, ease: "easeOut" }}
            className="h-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] rounded-full shadow-xs"
          />
        </div>

        {/* 8 Adventure Nodes */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4 sm:gap-3 relative z-10 min-w-[700px] lg:min-w-0">
          {mapNodes.map((node, index) => {
            const isUnlocked = currentLevel >= node.level_req;
            const isCurrent = (currentLevel - 1) === index;
            const isCompleted = currentLevel > node.level_req;

            return (
              <motion.div
                key={node.id}
                whileHover={{ scale: 1.05, y: -4 }}
                onClick={() => setSelectedNode(node)}
                className={`flex flex-col items-center text-center cursor-pointer group transition-all relative ${
                  isCurrent 
                    ? 'scale-105' 
                    : !isUnlocked 
                    ? 'opacity-50 hover:opacity-80' 
                    : 'opacity-90 hover:opacity-100'
                }`}
              >
                {/* Active Finny Mascot Marker */}
                {isCurrent && (
                  <div className="absolute -top-12 z-20 flex flex-col items-center animate-bounce">
                    <div className="w-9 h-9 rounded-full bg-[var(--color-accent-lavender)] border border-[var(--color-border)] flex items-center justify-center shadow-xs">
                      <FinnyMascot state="happy" size="xs" interactive={false} />
                    </div>
                    <div className="w-0 h-0 border-l-4 border-l-transparent border-r-4 border-r-transparent border-t-6 border-t-purple-400"></div>
                  </div>
                )}

                {/* Node Orb */}
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all relative shadow-lg ${
                  isCurrent
                    ? 'bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] border-2 border-[var(--color-border)] text-[var(--color-text-main)] shadow-xs ring-4 ring-cyan-500/20'
                    : isCompleted
                    ? 'bg-[var(--color-surface)] border-2 border-[#B2E3CA] text-[var(--color-inflow)] shadow-xs'
                    : isUnlocked
                    ? 'bg-[var(--color-surface)] border border-[var(--color-border)] text-[#4338CA]'
                    : 'bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-secondary)]'
                }`}>
                  {isCompleted ? (
                    <CheckCircle2 className="w-6 h-6 text-[var(--color-inflow)]" />
                  ) : isCurrent ? (
                    <Sparkles className="w-6 h-6 text-[var(--color-text-main)]" />
                  ) : isUnlocked ? (
                    <span className="tabular-nums font-black text-sm">{index + 1}</span>
                  ) : (
                    <Lock className="w-5 h-5 text-[var(--color-text-secondary)]" />
                  )}

                  {/* Level requirement badge */}
                  <span className="absolute -bottom-2 px-1.5 py-0.2 rounded-full text-[9px] tabular-nums font-black bg-[var(--color-bg)] border border-[var(--color-border)] text-[#4338CA]">
                    Lv.{node.level_req}
                  </span>
                </div>

                {/* Node Label */}
                <div className="mt-3.5 space-y-0.5">
                  <h5 className={`text-xs font-bold truncate max-w-[100px] ${
                    isCurrent ? 'text-[#4338CA]' : isUnlocked ? 'text-[var(--color-text-main)]' : 'text-[var(--color-text-secondary)]'
                  }`}>
                    {node.name}
                  </h5>
                  <span className="text-[10px] text-[var(--color-text-secondary)] tabular-nums block truncate max-w-[100px]">
                    {node.region}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Selected Node Details Drawer */}
      <AnimatePresence>
        {selectedNode && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="p-5 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] relative overflow-hidden space-y-3 tabular-nums text-xs"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[#4338CA] flex items-center justify-center">
                  <MapPin className="w-4 h-4 text-[#4338CA]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-extrabold text-[var(--color-text-main)] text-sm">
                      {selectedNode.name}
                    </h4>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      currentLevel >= selectedNode.level_req 
                        ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA]' 
                        : 'bg-[var(--color-accent-peach)] text-[var(--color-outflow)] border border-[#F2BEB0]'
                    }`}>
                      {currentLevel >= selectedNode.level_req ? 'UNLOCKED' : `LOCKED (Req. Lv.${selectedNode.level_req})`}
                    </span>
                  </div>
                  <span className="text-[var(--color-text-secondary)] text-[11px]">Region: {selectedNode.region} · Landmark: {selectedNode.landmark}</span>
                </div>
              </div>
              <button 
                onClick={() => setSelectedNode(null)}
                className="p-1 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-sidebar)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[var(--color-text-secondary)] leading-relaxed font-sans text-xs">
              {selectedNode.description}
            </p>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--color-border)] text-[11px]">
              <span className="text-[#4338CA] font-bold flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" />
                Regional Lore & Mastery Checkpoint
              </span>
              <span className="text-[var(--color-text-secondary)]">
                {currentLevel >= selectedNode.level_req 
                  ? '✓ Discovered & explored on your ledger voyage' 
                  : `Earn ${Math.max(0, (selectedNode.level_req * 100) - 50)} more XP to reach this zone.`}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
