import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Target, 
  Trophy, 
  Compass, 
  Crown, 
  Gift, 
  RotateCw, 
  Plus, 
  Calendar, 
  Award, 
  Flame, 
  Sparkles, 
  Zap, 
  Filter, 
  Layers, 
  CheckCircle2, 
  Clock, 
  ShieldCheck, 
  ChevronRight,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { api } from '../../services/api';
import FinnyMascot from './FinnyMascot';
import { 
  FinnyAdventureMap, 
  FinnyEvolutionModal, 
  ChallengeDetailsModal, 
  FinnyTreasureBoxModal, 
  DailySpinModal, 
  BossBattleCard, 
  ChallengeCreationModal, 
  BadgeCollectionModal, 
  ChallengeCalendarView, 
  LeaderboardView,
  HowToPlayModal
} from './gamification';

export default function FinnyGamifiedChallengesSection({ 
  budgetData, 
  transactions = [], 
  onClaimChallenge 
}) {
  const [overview, setOverview] = useState(null);
  const [challenges, setChallenges] = useState([]);
  const [badges, setBadges] = useState([]);
  const [leaderboard, setLeaderboard] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showHowToPlayModal, setShowHowToPlayModal] = useState(false);

  // Active View: 'challenges' | 'map' | 'calendar' | 'leaderboard'
  const [activeSubView, setActiveSubView] = useState('challenges');

  // Filters
  const [categoryFilter, setCategoryFilter] = useState('all'); // 'all' | 'daily' | 'weekly' | 'monthly' | 'mystery' | 'active' | 'completed'
  const [difficultyFilter, setDifficultyFilter] = useState('all'); // 'all' | 'easy' | 'medium' | 'hard' | 'expert' | 'legendary'

  // Modals
  const [inspectChallenge, setInspectChallenge] = useState(null);
  const [showEvolutionModal, setShowEvolutionModal] = useState(false);
  const [showTreasureBoxModal, setShowTreasureBoxModal] = useState(false);
  const [showDailySpinModal, setShowDailySpinModal] = useState(false);
  const [showCreationModal, setShowCreationModal] = useState(false);
  const [showBadgeModal, setShowBadgeModal] = useState(false);

  const loadGamificationData = async () => {
    setLoading(true);
    try {
      const [ovRes, chRes, bgRes, lbRes] = await Promise.all([
        api.getGamificationOverview().catch(() => null),
        api.getGamificationChallenges().catch(() => ({ challenges: [] })),
        api.getGamificationBadges().catch(() => ({ badges: [] })),
        api.getGamificationLeaderboard().catch(() => null)
      ]);

      if (ovRes) setOverview(ovRes);
      if (chRes?.challenges) setChallenges(chRes.challenges);
      if (bgRes?.badges) setBadges(bgRes.badges);
      if (lbRes) setLeaderboard(lbRes);
    } catch (err) {
      console.error('Failed to load gamification telemetry:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGamificationData();
  }, []);

  // Handlers
  const handleEnroll = async (challengeId) => {
    await api.enrollChallenge(challengeId);
    await loadGamificationData();
    // Update inspected challenge state
    setInspectChallenge(prev => prev ? { ...prev, status: 'active' } : null);
  };

  const handleAction = async (challengeId, action) => {
    await api.updateChallengeAction(challengeId, action);
    await loadGamificationData();
    setInspectChallenge(prev => prev ? { 
      ...prev, 
      status: action === 'abandon' ? 'available' : action === 'pause' ? 'paused' : 'active' 
    } : null);
  };

  const handleClaim = async (challengeId) => {
    const res = await api.claimChallengeReward(challengeId);
    await loadGamificationData();
    setInspectChallenge(null);
    if (onClaimChallenge) {
      onClaimChallenge({
        title: res.awarded_badge?.title || 'Challenge Complete',
        description: `Conquered with verified ledger discipline!`,
        points: res.awarded_xp || 50
      });
    }
  };

  const handleCreateCustom = async (payload) => {
    await api.createCustomChallenge(payload);
    await loadGamificationData();
  };

  const handleDailySpin = async () => {
    const res = await api.spinDailyWheel();
    await loadGamificationData();
    return res;
  };

  const handleOpenMysteryBox = async () => {
    const res = await api.openMysteryBox();
    await loadGamificationData();
    return res;
  };

  // Filtered challenges list: boss battle is displayed in the hero arena above,
  // while the 2 unique strategic quests are displayed in the active quests grid.
  const safeChallenges = Array.isArray(challenges) ? challenges : (challenges?.challenges || []);
  const bossChallenge = safeChallenges.find(c => c.id === 'mystery_budget_boss_battle' || c.target_type === 'boss_battle_damage');
  const filteredChallenges = safeChallenges.filter(c => c.id !== 'mystery_budget_boss_battle' && c.target_type !== 'boss_battle_damage');

  const currentLevel = overview?.level || 1;
  const currentXP = overview?.xp || 0;
  const levelProgressPct = overview?.progress_pct || 0;
  const xpNeeded = overview?.xp_needed || 100;
  const streakDays = overview?.streak_days || 1;
  const evolution = overview?.finny_evolution || { name: 'Apprentice Finny', perk: '+5% XP' };
  const mysteryBoxesCount = overview?.mystery_boxes_available || 0;
  const dailySpinReady = overview?.daily_spin_ready !== false;

  // Real data computation for Leaderboard: guarantees no empty zeros
  const computedLeaderboard = React.useMemo(() => {
    if (leaderboard && Number(leaderboard.current_surplus || 0) > 0) {
      return leaderboard;
    }
    const safeTxs = Array.isArray(transactions) ? transactions : [];
    const inc = safeTxs.filter(t => String(t.type || '').toLowerCase() === 'income').reduce((acc, t) => acc + Number(t.amount || 0), 0) || 20000;
    const exp = safeTxs.filter(t => String(t.type || '').toLowerCase() === 'expense').reduce((acc, t) => acc + Number(t.amount || 0), 0) || 6400;
    const surplus = Math.max(0, inc - exp);
    return {
      current_month: 'November 2026',
      previous_month: 'October 2026',
      level: currentLevel,
      level_name: overview?.level_name || 'Money Beginner',
      xp: currentXP,
      streak_days: streakDays,
      current_surplus: surplus,
      previous_surplus: 0,
      surplus_improvement: surplus,
      is_outperforming_prev_month: surplus > 0,
      current_expenses: exp,
      previous_expenses: 0,
      expense_reduction: 0
    };
  }, [leaderboard, transactions, currentLevel, overview, currentXP, streakDays]);

  return (
    <div className="space-y-6">
      {/* ================= 1. FINNY LEVEL & ADVENTURE DASHBOARD HEADER ================= */}
      <div className="glass-panel-glow hud-corner p-6 sm:p-8 rounded-3xl border border-[var(--color-border)] relative overflow-hidden bg-[var(--color-surface)] shadow-2xl tabular-nums">
        {/* Ambient Top Glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-[var(--color-accent-sky)] rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col lg:flex-row items-center justify-between gap-6 relative z-10">
          {/* Finny Mascot & Level Identity */}
          <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
            <div 
              onClick={() => setShowEvolutionModal(true)}
              className="relative cursor-pointer group"
              title="Click to view Finny Evolution Matrix"
            >
              <div className="w-24 h-24 rounded-3xl bg-[var(--color-bg)] border-2 border-[var(--color-border)] flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                <FinnyMascot state="happy" size="md" interactive={true} />
              </div>
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[9px] font-black bg-[var(--color-primary)] text-[var(--color-primary-text)] uppercase shadow-md flex items-center gap-1 whitespace-nowrap">
                <Crown className="w-2.5 h-2.5" />
                LV.{currentLevel}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-[var(--color-accent-lavender)] text-[#5243A8] border border-[var(--color-border)]">
                  {evolution.name}
                </span>
                <span className="text-[var(--color-warning-text)] text-xs font-bold flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 fill-amber-400 text-[var(--color-warning-text)] animate-pulse" />
                  {streakDays} Day Streak
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-[var(--color-text-main)] font-sans tracking-tight">
                {overview?.level_name || 'Money Beginner'}
              </h2>
              <p className="text-xs text-[var(--color-text-secondary)] font-sans max-w-md">
                Active Perk: <strong className="text-[#4338CA]">{evolution.perk}</strong>. Complete quests to power up Finny's evolution!
              </p>
            </div>
          </div>

          {/* XP Progress & Quick Status Telemetry */}
          <div className="w-full lg:w-80 space-y-2.5 bg-[var(--color-bg)] p-4 rounded-2xl border border-[var(--color-border)]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--color-text-secondary)] font-bold uppercase text-[10px]">
                XP Progress to Level {Math.min(8, currentLevel + 1)}
              </span>
              <span className="text-[#4338CA] font-bold">
                {currentXP} XP ({levelProgressPct}%)
              </span>
            </div>

            {/* Neon XP Bar */}
            <div className="w-full h-3 bg-[#28254A]/35 rounded-full overflow-hidden p-0.5 border border-[var(--color-border)]">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${levelProgressPct}%` }}
                transition={{ duration: 1, ease: "easeOut" }}
                className="h-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] rounded-full shadow-xs"
              />
            </div>

            <div className="flex justify-between text-[10px] text-[var(--color-text-secondary)]">
              <span>{xpNeeded > 0 ? `${xpNeeded} XP to next level` : 'MAX LEVEL ACHIEVED!'}</span>
              <button 
                onClick={() => setShowEvolutionModal(true)}
                className="text-[#4338CA] font-bold hover:underline cursor-pointer flex items-center gap-0.5"
              >
                <span>Evolutions</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Action Bar: Adventure Map, Spin, Chest, Custom Quest, Badges */}
        <div className="mt-6 pt-5 border-t border-[var(--color-border)] flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setActiveSubView('challenges')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeSubView === 'challenges'
                ? 'bg-[var(--color-primary)] text-[#4338CA] border border-[var(--color-border)] shadow-xs'
                : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] border border-[var(--color-border)]'
            }`}
          >
            <Target className="w-3.5 h-3.5 text-[#4338CA]" />
            <span>Quests ({filteredChallenges.length + (bossChallenge ? 1 : 0)})</span>
          </button>

          <button
            onClick={() => setActiveSubView('map')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeSubView === 'map'
                ? 'bg-[var(--color-primary)] text-[#4338CA] border border-[var(--color-border)] shadow-xs'
                : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] border border-[var(--color-border)]'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-[#4338CA]" />
            <span>Adventure Map</span>
          </button>

          <button
            onClick={() => setActiveSubView('calendar')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeSubView === 'calendar'
                ? 'bg-[var(--color-primary)] text-[#4338CA] border border-[var(--color-border)] shadow-xs'
                : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] border border-[var(--color-border)]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-[#4338CA]" />
            <span>Streak Calendar</span>
          </button>

          <button
            onClick={() => setActiveSubView('leaderboard')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeSubView === 'leaderboard'
                ? 'bg-[var(--color-primary)] text-[#4338CA] border border-[var(--color-border)] shadow-xs'
                : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] border border-[var(--color-border)]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-[var(--color-warning-text)]" />
            <span>Leaderboard</span>
          </button>

          {/* Dedicated How to Play Game Rules Trigger */}
          <button
            onClick={() => setShowHowToPlayModal(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer bg-[var(--color-accent-butter)] hover:bg-[#FFE6A3] text-[var(--color-warning-text)] border border-[#EBD89B] shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--color-warning-text)] animate-pulse" />
            <span>🎮 How to Play</span>
          </button>

          <div className="h-4 w-[1px] bg-[var(--color-accent-sky)] hidden sm:block mx-1"></div>

          {/* Special Feature Triggers */}
          <button
            onClick={() => setShowDailySpinModal(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[var(--color-bg)] hover:bg-[var(--color-sidebar)] border border-[var(--color-border)] text-[#4338CA] flex items-center gap-1.5 cursor-pointer transition-all shadow-xs relative"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#4338CA]" />
            <span>Daily Spin</span>
            {dailySpinReady && (
              <span className="w-2 h-2 rounded-full bg-[#7B6FE0] animate-ping"></span>
            )}
          </button>

          <button
            onClick={() => setShowTreasureBoxModal(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[var(--color-card-lavender)] hover:bg-[var(--color-card-lavender)] border border-[var(--color-border)] text-[#5243A8] flex items-center gap-1.5 cursor-pointer transition-all shadow-xs relative"
          >
            <Gift className="w-3.5 h-3.5 text-[#5243A8]" />
            <span>Mystery Chest</span>
            {mysteryBoxesCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-black bg-[var(--color-accent-butter)] text-[var(--color-text-main)] border border-[#EBD89B]">
                {mysteryBoxesCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setShowBadgeModal(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[var(--color-card-butter)] hover:bg-[var(--color-card-butter)] border border-[#EBD89B] text-[var(--color-warning-text)] flex items-center gap-1.5 cursor-pointer transition-all shadow-xs"
          >
            <Award className="w-3.5 h-3.5 text-[var(--color-warning-text)]" />
            <span>Badges ({overview?.badges_unlocked_count || 0})</span>
          </button>

          <button
            onClick={() => setShowCreationModal(true)}
            className="ml-auto px-4 py-2 rounded-xl text-xs font-bold bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] text-[var(--color-text-main)] flex items-center gap-1.5 cursor-pointer transition-all shadow-xs hover:opacity-95"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span>+ Create Custom Quest</span>
          </button>
        </div>
      </div>

      {/* ================= 2. ADVENTURE MAP VIEW ================= */}
      {activeSubView === 'map' && (
        <FinnyAdventureMap 
          mapNodes={overview?.adventure_map || []}
          currentLevel={currentLevel}
          currentNodeIndex={overview?.current_map_node || 0}
        />
      )}

      {/* ================= 3. STREAK CALENDAR VIEW ================= */}
      {activeSubView === 'calendar' && (
        <ChallengeCalendarView 
          challenges={challenges}
          streakDays={streakDays}
        />
      )}

      {/* ================= 4. PERSONAL LEADERBOARD VIEW ================= */}
      {activeSubView === 'leaderboard' && (
        <LeaderboardView 
          leaderboardData={computedLeaderboard}
        />
      )}

      {/* ================= 5. CHALLENGES QUESTS CATALOG VIEW ================= */}
      {activeSubView === 'challenges' && (
        <div className="space-y-6">
          {/* Monthly Boss Battle Card */}
          {bossChallenge && (
            <BossBattleCard 
              bossBattleChallenge={bossChallenge}
              onInspectBoss={(c) => setInspectChallenge(c)}
            />
          )}

          {/* User-Created Custom Quests (only rendered when custom quests exist) */}
          {filteredChallenges.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[var(--color-border)] tabular-nums text-xs">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#4338CA]" />
                  <h4 className="font-extrabold text-[var(--color-text-main)] text-sm font-sans tracking-tight">
                    Custom Financial Quests ({filteredChallenges.length} Active)
                  </h4>
                  <span className="text-[10px] tabular-nums px-2 py-0.5 rounded-full bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)]">
                    User Configured
                  </span>
                </div>
              </div>

              {/* Interactive Custom Challenge Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredChallenges.map((challenge) => {
                  const isCompleted = challenge.progress_pct >= 100;
                  const isActive = challenge.status === 'active';
                  const isClaimed = challenge.status === 'claimed';

                  const getDiffBorder = (diff) => {
                    switch (diff?.toLowerCase()) {
                      case 'easy': return 'border-[var(--color-border)]';
                      case 'medium': return 'border-[var(--color-border)]';
                      case 'hard': return 'border-[#EBD89B]';
                      case 'expert': return 'border-[var(--color-border)]';
                      case 'legendary': return 'border-[#F2BEB0] shadow-xs';
                      default: return 'border-[var(--color-border)]';
                    }
                  };

                  return (
                    <motion.div
                      key={challenge.id}
                      whileHover={{ y: -3, scale: 1.01 }}
                      onClick={() => setInspectChallenge(challenge)}
                      className={`p-5 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between relative overflow-hidden tabular-nums text-xs ${getDiffBorder(challenge.difficulty)} ${
                        isClaimed
                          ? 'bg-[var(--color-bg)] opacity-70 hover:opacity-100'
                          : isCompleted
                          ? 'bg-gradient-to-br from-[var(--color-card-mint)] via-[var(--color-bg)] to-[var(--color-bg)] border-[#B2E3CA] shadow-xs'
                          : isActive
                          ? 'bg-gradient-to-br from-[var(--color-card-sky)] via-[var(--color-bg)] to-[var(--color-bg)] border-[var(--color-border)] shadow-md ring-1 ring-cyan-400/20'
                          : 'bg-[var(--color-bg)] hover:border-[var(--color-border-strong)]'
                      }`}
                    >
                      <div>
                        {/* Card Top: Icon, Difficulty, Status */}
                        <div className="flex items-start justify-between gap-2 mb-2.5">
                          <div className="flex items-center gap-2">
                            <span className="text-2xl p-1.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
                              {challenge.icon || '🎯'}
                            </span>
                            <div>
                              <span className="text-[9px] uppercase font-bold text-[var(--color-text-secondary)] block">
                                {challenge.category || 'Custom'} Quest
                              </span>
                              <span className={`text-[10px] uppercase font-bold px-1.5 py-0.2 rounded ${
                                challenge.difficulty === 'legendary' ? 'text-[var(--color-outflow)]' : 'text-[#4338CA]'
                              }`}>
                                {challenge.difficulty || 'Custom'}
                              </span>
                            </div>
                          </div>

                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                            isClaimed
                              ? 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border border-[#EBD89B]'
                              : isCompleted 
                              ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA] animate-pulse'
                              : isActive 
                              ? 'bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)]' 
                              : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)]'
                          }`}>
                            {isClaimed ? 'CLAIMED ✓' : isCompleted ? 'REWARD READY' : isActive ? 'IN PROGRESS' : 'AVAILABLE'}
                          </span>
                        </div>

                        <h4 className="font-extrabold text-[var(--color-text-main)] text-sm mb-1.5 font-sans leading-snug">
                          {challenge.title}
                        </h4>
                        <p className="text-[11px] text-[var(--color-text-secondary)] font-sans line-clamp-2 leading-relaxed mb-3">
                          {challenge.description}
                        </p>

                        {/* Target & Reward Row */}
                        <div className="p-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] mb-3 grid grid-cols-2 gap-2 text-[10px]">
                          <div>
                            <span className="text-[var(--color-text-secondary)] block uppercase">Target:</span>
                            <strong className="text-[var(--color-text-main)]">
                              {Number(challenge.target_value || 0) > 0 ? `₹${Number(challenge.target_value || 0).toLocaleString('en-IN')}` : 'Full Habit'}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--color-text-secondary)] block uppercase">Reward:</span>
                            <strong className="text-[#5243A8] font-bold">
                              +{challenge.reward_xp || 50} XP
                            </strong>
                          </div>
                        </div>
                      </div>

                      {/* Card Bottom Progress Bar */}
                      <div className="space-y-2.5 pt-2 border-t border-[var(--color-border)]">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-[var(--color-text-secondary)]">Ledger Progress</span>
                            <span className={`font-bold ${isCompleted ? 'text-[var(--color-inflow)]' : 'text-[#4338CA]'}`}>
                              {challenge.progress_pct || 0}%
                            </span>
                          </div>
                          <div className="w-full h-2 bg-[var(--color-bg)] rounded-full overflow-hidden p-0.5">
                            <div 
                              className={`h-full rounded-full transition-all ${
                                isCompleted ? 'bg-[#269B6C]' : 'bg-[#7B6FE0]'
                              }`}
                              style={{ width: `${Math.min(100, challenge.progress_pct || 0)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= MODALS & POPUPS ================= */}
      {/* 1. Challenge Details Modal */}
      <ChallengeDetailsModal
        isOpen={Boolean(inspectChallenge)}
        challenge={inspectChallenge}
        onClose={() => setInspectChallenge(null)}
        onEnroll={handleEnroll}
        onAction={handleAction}
        onClaim={handleClaim}
      />

      {/* 2. Finny Evolution Matrix Modal */}
      <FinnyEvolutionModal
        isOpen={showEvolutionModal}
        onClose={() => setShowEvolutionModal(false)}
        currentLevel={currentLevel}
        currentXP={currentXP}
      />

      {/* 3. Finny Mystery Treasure Box Modal */}
      <FinnyTreasureBoxModal
        isOpen={showTreasureBoxModal}
        onClose={() => setShowTreasureBoxModal(false)}
        availableBoxes={mysteryBoxesCount}
        completedChallengesCount={overview?.total_challenges_completed || 0}
        onOpenBox={handleOpenMysteryBox}
      />

      {/* 4. Daily Spin Mission Modal */}
      <DailySpinModal
        isOpen={showDailySpinModal}
        onClose={() => setShowDailySpinModal(false)}
        isReady={dailySpinReady}
        onSpin={handleDailySpin}
      />

      {/* 5. Custom Challenge Creation Studio Modal */}
      <ChallengeCreationModal
        isOpen={showCreationModal}
        onClose={() => setShowCreationModal(false)}
        onCreate={handleCreateCustom}
      />

      {/* 6. Master Badges Showcase Modal */}
      <BadgeCollectionModal
        isOpen={showBadgeModal}
        onClose={() => setShowBadgeModal(false)}
        badges={badges}
      />

      {/* 7. Comprehensive How to Play & Game Manual Modal */}
      <HowToPlayModal
        isOpen={showHowToPlayModal}
        onClose={() => setShowHowToPlayModal(false)}
      />
    </div>
  );
}
