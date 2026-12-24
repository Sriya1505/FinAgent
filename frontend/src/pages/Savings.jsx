import React, { useState, useEffect } from 'react';
import { 
  Target, 
  Calendar, 
  Plus, 
  Trash2, 
  TrendingUp, 
  CheckCircle2, 
  AlertCircle,
  ShieldCheck,
  Coins,
  X,
  Edit3,
  Minus,
  Sparkles,
  Award,
  ChevronRight,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../services/api';
import { FinnyMascot, useFinny, AchievementCelebrationModal } from '../components/finny';
import FinancialTooltip from '../components/FinancialTooltip';

export default function Savings() {
  const [goalsData, setGoalsData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [depositModalGoal, setDepositModalGoal] = useState(null);
  const [depositAmount, setDepositAmount] = useState('');
  const [withdrawModalGoal, setWithdrawModalGoal] = useState(null);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [editingGoal, setEditingGoal] = useState(null);
  const [inspectGoal, setInspectGoal] = useState(null);
  const [celebrationGoal, setCelebrationGoal] = useState(null);

  const { reactToPage } = useFinny();

  useEffect(() => {
    reactToPage('savings');
  }, [reactToPage]);

  const [newGoal, setNewGoal] = useState({
    title: '',
    target_amount: '',
    current_amount: '0',
    deadline: ''
  });

  const loadGoals = async () => {
    setLoading(true);
    try {
      const res = await api.getSavingsGoals();
      setGoalsData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGoals();
  }, []);

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    if (!newGoal.title || !newGoal.target_amount || !newGoal.deadline) return;

    try {
      await api.createSavingsGoal({
        title: newGoal.title,
        target_amount: parseFloat(newGoal.target_amount),
        current_amount: parseFloat(newGoal.current_amount || '0'),
        deadline: newGoal.deadline
      });
      setShowAddModal(false);
      setNewGoal({ title: '', target_amount: '', current_amount: '0', deadline: '' });
      loadGoals();
    } catch (err) {
      alert(err.message || 'Failed to create goal');
    }
  };

  const handleDeposit = async (e) => {
    e.preventDefault();
    if (!depositModalGoal || !depositAmount || parseFloat(depositAmount) <= 0) return;

    const added = parseFloat(depositAmount);
    const newAmt = depositModalGoal.current_amount + added;
    try {
      await api.updateSavingsGoalProgress(depositModalGoal.goal_id, newAmt);
      if (newAmt >= depositModalGoal.target_amount && depositModalGoal.current_amount < depositModalGoal.target_amount) {
        setCelebrationGoal({ ...depositModalGoal, current_amount: newAmt });
      }
      setDepositModalGoal(null);
      setDepositAmount('');
      loadGoals();
    } catch (err) {
      alert(err.message || 'Failed to deposit savings');
    }
  };

  const handleWithdraw = async (e) => {
    e.preventDefault();
    if (!withdrawModalGoal || !withdrawAmount || parseFloat(withdrawAmount) <= 0) return;

    const deducted = parseFloat(withdrawAmount);
    const newAmt = Math.max(0, withdrawModalGoal.current_amount - deducted);
    try {
      await api.updateSavingsGoalProgress(withdrawModalGoal.goal_id, newAmt);
      setWithdrawModalGoal(null);
      setWithdrawAmount('');
      loadGoals();
    } catch (err) {
      alert(err.message || 'Failed to withdraw from goal');
    }
  };

  const handleSaveEditGoal = async (e) => {
    e.preventDefault();
    if (!editingGoal) return;

    try {
      await api.updateSavingsGoal(editingGoal.goal_id, {
        title: editingGoal.title.trim(),
        target_amount: parseFloat(editingGoal.target_amount),
        deadline: editingGoal.deadline
      });
      setEditingGoal(null);
      loadGoals();
    } catch (err) {
      alert(err.message || 'Failed to update goal');
    }
  };

  const handleDeleteGoal = async (id) => {
    if (window.confirm('Are you sure you want to delete this savings goal?')) {
      try {
        await api.deleteSavingsGoal(id);
        loadGoals();
      } catch (err) {
        alert(err.message || 'Failed to delete');
      }
    }
  };

  if (loading || !goalsData) {
    return (
      <div className="p-16 text-center text-xs text-[var(--color-text-secondary)] tabular-nums flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="relative">
          <div className="w-10 h-10 rounded-full border-2 border-[var(--color-border)] border-t-cyan-400 animate-spin"></div>
          <div className="absolute inset-0 rounded-full blur-md bg-[var(--color-accent-sky)]"></div>
        </div>
        <span className="text-[#4338CA] font-bold uppercase tracking-wider ">
          Calculating Savings Horizon Telemetry...
        </span>
      </div>
    );
  }

  const { goals, current_monthly_surplus, total_targets, total_saved_so_far } = goalsData;
  const hasCompletedGoal = goals.some(g => g.progress_pct >= 100);

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8 max-w-7xl mx-auto overflow-x-hidden">
      
      {/* Finny Mascot Savings Companion Banner */}
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-3xl p-5 sm:p-6 shadow-sm flex items-center gap-4 sm:gap-6 relative overflow-visible hud-corner">
        <FinnyMascot
          state={hasCompletedGoal ? 'celebrating' : (goals.length > 0 ? 'happy' : 'welcoming')}
          size="lg"
          interactive={true}
        />
        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-[var(--color-text-main)] text-base tracking-tight flex items-center gap-2">
              Finny Savings Coach
              <span className="w-1.5 h-1.5 rounded-full bg-[#269B6C] animate-pulse"></span>
            </span>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] tabular-nums font-bold ${
              hasCompletedGoal
                ? 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border border-[#EBD89B]'
                : 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA]'
            }`}>
              {hasCompletedGoal ? 'Milestone Achieved! 🎉' : 'Savings Momentum'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[var(--color-text-main)] leading-relaxed font-sans font-medium">
            {hasCompletedGoal
              ? "Woohoo! You reached your savings goal. I'm so proud of you!"
              : (goals.length > 0
                  ? "Every deposit brings you closer to your target! Keep up the great financial momentum."
                  : "Set your first savings goal, and let's conquer it together!")}
          </p>
        </div>
      </div>

      {/* Top Banner (Lunetra Futuristic Glass HUD) */}
      <div className="glass-panel-glow hud-corner p-6 rounded-3xl border border-[var(--color-border)] relative overflow-hidden bg-[var(--color-surface)]">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--color-primary)] to-transparent"></div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 text-[10px] font-bold bg-[var(--color-accent-sky)] text-[#4338CA] rounded-full border border-[var(--color-border)] tabular-nums uppercase tracking-wider">
                SAVINGS HORIZON MATRIX
              </span>
              <span className="text-xs text-[var(--color-text-secondary)] tabular-nums">Targeting {goals.length} Major Milestones</span>
            </div>
            <h3 className="text-3xl font-black text-[var(--color-text-main)] tabular-nums  mt-1.5">
              ₹{total_saved_so_far.toLocaleString('en-IN')} <span className="text-sm font-normal text-[var(--color-text-secondary)]">saved of ₹{total_targets.toLocaleString('en-IN')}</span>
            </h3>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1 tabular-nums">
              Current Monthly Surplus: <strong className="text-[var(--color-inflow)] tabular-nums">₹{current_monthly_surplus.toLocaleString('en-IN')}</strong> available for goal contributions.
            </p>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 text-xs font-black text-[var(--color-text-main)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] rounded-xl shadow-xs shrink-0 tabular-nums transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Savings Goal
          </button>
        </div>
      </div>

      {/* Goals Cards Grid */}
      {goals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {goals.map((g) => {
            const isComplete = g.progress_pct >= 100;

            return (
              <motion.div 
                key={g.goal_id} 
                whileHover={{ y: -3 }}
                className={`glass-panel hud-corner p-6 rounded-3xl border transition-all flex flex-col justify-between space-y-4 shadow-xl ${
                  isComplete
                    ? 'border-[#B2E3CA] bg-gradient-to-b from-[var(--color-card-mint)] to-[var(--color-bg)]'
                    : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)] bg-[var(--color-surface)]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between mb-2">
                    <div 
                      onClick={() => setInspectGoal(g)}
                      className="flex items-center gap-2.5 cursor-pointer group"
                      title="Click to view detailed milestones"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[#4338CA] flex items-center justify-center font-bold group-hover:bg-[#C4E4FF] transition-colors">
                        <Target className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-[var(--color-text-main)] text-base leading-tight group-hover:text-[var(--color-text-main)] transition-colors flex items-center gap-1.5">
                          <span>{g.title}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-[#4338CA] opacity-0 group-hover:opacity-100 transition-opacity" />
                        </h4>
                        <span className="text-[11px] text-[var(--color-text-secondary)] flex items-center gap-1 mt-0.5 tabular-nums">
                          <Calendar className="w-3 h-3 text-[#4338CA]" /> Due: {g.deadline} ({g.months_remaining} mo left)
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setEditingGoal(g)}
                        className="p-1.5 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] transition-colors rounded-lg hover:bg-[var(--color-accent-sky)] cursor-pointer"
                        title="Edit goal parameters"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteGoal(g.goal_id)}
                        className="p-1.5 text-[var(--color-text-secondary)] hover:text-[var(--color-outflow)] transition-colors rounded-lg hover:bg-[var(--color-accent-peach)] cursor-pointer"
                        title="Delete goal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Clickable Progress Section */}
                  <div 
                    onClick={() => setInspectGoal(g)}
                    className="space-y-1.5 mt-4 p-3 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] transition-all cursor-pointer"
                    title="Click to view contribution history"
                  >
                    <div className="flex justify-between text-xs tabular-nums font-semibold">
                      <span className="text-[var(--color-text-secondary)]">Saved: <strong className="text-[var(--color-text-main)]">₹{g.current_amount.toLocaleString('en-IN')}</strong></span>
                      <span className="text-[#4338CA]  font-bold">{g.progress_pct}%</span>
                    </div>
                    <div className="w-full h-3 bg-[var(--color-bg)] rounded-full overflow-hidden border border-[var(--color-border)] p-0.5">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, g.progress_pct)}%` }}
                        transition={{ duration: 0.8, ease: "easeOut" }}
                        className={`h-full rounded-full transition-all duration-500 ${
                          isComplete 
                            ? 'bg-[#269B6C] shadow-xs' 
                            : 'bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] shadow-xs'
                        }`}
                      />
                    </div>
                    <div className="flex justify-between items-center text-[11px] tabular-nums pt-0.5">
                      <span className="text-[var(--color-text-secondary)]">Target Amount:</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingGoal(g);
                        }}
                        className="text-[#4338CA] hover:underline font-bold"
                        title="Click to edit target amount"
                      >
                        ₹{g.target_amount.toLocaleString('en-IN')} ✏️
                      </button>
                    </div>
                  </div>

                  {/* Feasibility Telemetry Box */}
                  <div className="mt-3.5 p-3.5 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] text-xs space-y-1.5 tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-[var(--color-text-secondary)]">Required Monthly:</span>
                      <span className="font-bold text-[var(--color-text-main)]">₹{g.required_monthly_savings.toLocaleString('en-IN')}/mo</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-[var(--color-text-secondary)]">Remaining Gap: ₹{g.remaining_amount.toLocaleString('en-IN')}</span>
                      <span className={`px-2 py-0.5 font-bold rounded-full ${
                        g.is_feasible 
                          ? 'bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA]' 
                          : 'bg-[var(--color-accent-butter)] text-[var(--color-warning-text)] border border-[#EBD89B]'
                      }`}>
                        {g.is_feasible ? 'Feasible' : 'Requires Trimming'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Deposit & Withdraw Action Buttons */}
                <div className="flex items-center gap-2 pt-2 border-t border-[var(--color-border)] tabular-nums">
                  <button
                    onClick={() => setDepositModalGoal(g)}
                    className="flex-1 py-2 text-xs font-bold text-[var(--color-text-main)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" /> Deposit
                  </button>
                  <button
                    onClick={() => setWithdrawModalGoal(g)}
                    className="flex-1 py-2 text-xs font-bold text-[var(--color-outflow)] bg-[var(--color-accent-peach)] border border-[#F2BEB0] hover:bg-[#FFD3C8] rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" /> Withdraw
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="glass-panel hud-corner p-16 rounded-3xl border border-[var(--color-border)] text-center space-y-4 bg-[var(--color-bg)] tabular-nums">
          <Target className="w-12 h-12 text-[#4338CA] mx-auto" />
          <div className="space-y-1">
            <h4 className="text-lg font-bold text-[var(--color-text-main)]">No Savings Milestones Active</h4>
            <p className="text-xs text-[var(--color-text-secondary)] max-w-sm mx-auto font-sans">
              Create targets with assigned deadlines to calculate required monthly deposits and feasibility against your surplus.
            </p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-5 py-2.5 text-xs font-black text-[var(--color-text-main)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] rounded-xl hover:opacity-95 shadow-md  cursor-pointer"
          >
            + Create First Goal
          </button>
        </div>
      )}

      {/* ================= MODAL: ADD GOAL ================= */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-3xl max-w-sm w-full p-6 border border-[var(--color-border)] space-y-4 shadow-2xl relative bg-[var(--color-surface)] max-h-[92dvh] sm:max-h-none overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--color-border)]">
              <h3 className="text-base font-bold text-[var(--color-text-main)] flex items-center gap-2">
                <Target className="w-4 h-4 text-[#4338CA]" />
                Add Savings Goal
              </h3>
              <button onClick={() => setShowAddModal(false)} className="p-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateGoal} className="space-y-3 text-xs">
              <div>
                <label className="block text-[var(--color-text-secondary)] tabular-nums mb-1">GOAL TITLE</label>
                <input
                  type="text"
                  placeholder="e.g. Emergency Fund, New Laptop..."
                  value={newGoal.title}
                  onChange={(e) => setNewGoal({ ...newGoal, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)]"
                  required
                />
              </div>

              <div>
                <label className="block text-[var(--color-text-secondary)] tabular-nums mb-1">TARGET AMOUNT (₹)</label>
                <input
                  type="number"
                  placeholder="e.g. 50000"
                  value={newGoal.target_amount}
                  onChange={(e) => setNewGoal({ ...newGoal, target_amount: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)] tabular-nums"
                  required
                />
              </div>

              <div>
                <label className="block text-[var(--color-text-secondary)] tabular-nums mb-1">STARTING DEPOSIT (₹)</label>
                <input
                  type="number"
                  placeholder="0"
                  value={newGoal.current_amount}
                  onChange={(e) => setNewGoal({ ...newGoal, current_amount: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)] tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[var(--color-text-secondary)] tabular-nums mb-1">TARGET DEADLINE</label>
                <input
                  type="date"
                  value={newGoal.deadline}
                  onChange={(e) => setNewGoal({ ...newGoal, deadline: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)] tabular-nums"
                  required
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 text-xs font-semibold text-[var(--color-text-secondary)] bg-[var(--color-sidebar)] border border-[var(--color-border)] rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-black text-[var(--color-text-main)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] rounded-xl shadow-md tabular-nums"
                >
                  Save Goal
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* ================= MODAL: DEPOSIT ================= */}
      {depositModalGoal && (
        <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-3xl max-w-sm w-full p-6 border border-[#B2E3CA] space-y-4 shadow-2xl relative bg-[var(--color-surface)] max-h-[92dvh] sm:max-h-none overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#B2E3CA]">
              <h3 className="text-base font-bold text-[var(--color-text-main)] flex items-center gap-2">
                <Coins className="w-4 h-4 text-[var(--color-inflow)]" />
                Deposit to {depositModalGoal.title}
              </h3>
              <button onClick={() => setDepositModalGoal(null)} className="p-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleDeposit} className="space-y-4 text-xs tabular-nums">
              <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[#B2E3CA] text-[var(--color-text-secondary)] space-y-1">
                <div className="flex justify-between">
                  <span>Current Saved:</span>
                  <span className="text-[var(--color-inflow)] font-bold">₹{depositModalGoal.current_amount.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                  <span>Target:</span>
                  <span>₹{depositModalGoal.target_amount.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div>
                <label className="block text-[var(--color-text-secondary)] mb-1">DEPOSIT AMOUNT (₹)</label>
                <input
                  type="number"
                  placeholder="e.g. 5000"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg)] border border-[#B2E3CA] text-[var(--color-text-main)] outline-none focus:border-[#B2E3CA] text-sm"
                  required
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setDepositModalGoal(null)}
                  className="flex-1 py-2.5 text-xs text-[var(--color-text-secondary)] bg-[var(--color-sidebar)] border border-[var(--color-border)] rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-bold text-[var(--color-text-main)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] rounded-xl shadow-md"
                >
                  Confirm Deposit
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* ================= MODAL: WITHDRAW ================= */}
      {withdrawModalGoal && (
        <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-3xl max-w-sm w-full p-6 border border-[#F2BEB0] space-y-4 shadow-2xl relative bg-[var(--color-surface)] max-h-[92dvh] sm:max-h-none overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#F2BEB0]">
              <h3 className="text-base font-bold text-[var(--color-text-main)] flex items-center gap-2">
                <Minus className="w-4 h-4 text-[var(--color-outflow)]" />
                Withdraw from {withdrawModalGoal.title}
              </h3>
              <button onClick={() => setWithdrawModalGoal(null)} className="p-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleWithdraw} className="space-y-4 text-xs tabular-nums">
              <div className="p-3 rounded-xl bg-[var(--color-bg)] border border-[#F2BEB0] text-[var(--color-text-secondary)] space-y-1">
                <div className="flex justify-between">
                  <span>Available Balance:</span>
                  <span className="text-[var(--color-text-main)] font-bold">₹{withdrawModalGoal.current_amount.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div>
                <label className="block text-[var(--color-text-secondary)] mb-1">WITHDRAW AMOUNT (₹)</label>
                <input
                  type="number"
                  placeholder="e.g. 2000"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg)] border border-[#F2BEB0] text-[var(--color-text-main)] outline-none focus:border-[#F2BEB0] text-sm"
                  required
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setWithdrawModalGoal(null)}
                  className="flex-1 py-2.5 text-xs text-[var(--color-text-secondary)] bg-[var(--color-sidebar)] border border-[var(--color-border)] rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-bold text-[var(--color-outflow)] bg-[var(--color-accent-peach)] hover:bg-[#FFD3C8] border border-[#F2BEB0] rounded-xl shadow-md"
                >
                  Confirm Withdraw
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* ================= MODAL: EDIT GOAL ================= */}
      {editingGoal && (
        <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-3xl max-w-sm w-full p-6 border border-[var(--color-border)] space-y-4 shadow-2xl relative bg-[var(--color-surface)] max-h-[92dvh] sm:max-h-none overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--color-border)]">
              <h3 className="text-base font-bold text-[var(--color-text-main)] flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#4338CA]" />
                Edit Savings Goal
              </h3>
              <button onClick={() => setEditingGoal(null)} className="p-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditGoal} className="space-y-3.5 text-xs tabular-nums">
              <div>
                <label className="block text-[var(--color-text-secondary)] mb-1">GOAL TITLE</label>
                <input
                  type="text"
                  value={editingGoal.title}
                  onChange={(e) => setEditingGoal({ ...editingGoal, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)]"
                  required
                />
              </div>

              <div>
                <label className="block text-[var(--color-text-secondary)] mb-1">TARGET AMOUNT (₹)</label>
                <input
                  type="number"
                  value={editingGoal.target_amount}
                  onChange={(e) => setEditingGoal({ ...editingGoal, target_amount: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)]"
                  required
                />
              </div>

              <div>
                <label className="block text-[var(--color-text-secondary)] mb-1">TARGET DEADLINE</label>
                <input
                  type="date"
                  value={editingGoal.deadline}
                  onChange={(e) => setEditingGoal({ ...editingGoal, deadline: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-main)] outline-none focus:border-[var(--color-focus-ring)]"
                  required
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setEditingGoal(null)}
                  className="flex-1 py-2.5 text-xs text-[var(--color-text-secondary)] bg-[var(--color-sidebar)] border border-[var(--color-border)] rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-bold text-[var(--color-text-main)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] rounded-xl shadow-md"
                >
                  Update Goal
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* ================= MODAL: INSPECT GOAL ROADMAP ================= */}
      {inspectGoal && (
        <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-panel-glow hud-corner rounded-t-3xl sm:rounded-3xl max-w-md w-full p-6 border border-[var(--color-border)] space-y-4 shadow-2xl relative bg-[var(--color-surface)] max-h-[92dvh] sm:max-h-none overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border)]">
              <div>
                <h3 className="text-base font-bold text-[var(--color-text-main)] flex items-center gap-2">
                  <Target className="w-5 h-5 text-[#4338CA]" />
                  {inspectGoal.title} Roadmap
                </h3>
                <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">Contribution telemetry and feasibility</p>
              </div>
              <button onClick={() => setInspectGoal(null)} className="p-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] space-y-3 tabular-nums text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Total Saved So Far:</span>
                <span className="text-[var(--color-inflow)] font-bold">₹{inspectGoal.current_amount.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Total Target Amount:</span>
                <span className="text-[var(--color-text-main)] font-bold">₹{inspectGoal.target_amount.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Remaining Deficit:</span>
                <span className="text-[var(--color-warning-text)]">₹{inspectGoal.remaining_amount.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Months Remaining:</span>
                <span className="text-[#4338CA] font-bold">{inspectGoal.months_remaining} months</span>
              </div>
              <div className="pt-2 border-t border-[var(--color-border)] flex justify-between">
                <span className="text-[var(--color-text-secondary)] font-bold">Required Monthly Pace:</span>
                <span className="text-[var(--color-inflow)] font-black">₹{inspectGoal.required_monthly_savings.toLocaleString('en-IN')}/mo</span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--color-card-lavender)] border border-[var(--color-border)] flex items-center gap-3">
              <FinnyMascot state={inspectGoal.is_feasible ? 'happy' : 'thinking'} size="xs" interactive={true} />
              <p className="text-xs text-[#5243A8] leading-snug">
                {inspectGoal.is_feasible
                  ? "Your current monthly surplus is sufficient to meet this required pace easily!"
                  : "Your monthly surplus is currently tighter than the required deposit. Consider trimming discretionary categories in Budgets."}
              </p>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setInspectGoal(null)}
                className="px-5 py-2 text-xs font-bold bg-[var(--color-sidebar)] hover:bg-[var(--color-sidebar)] text-[var(--color-text-main)] rounded-xl tabular-nums"
              >
                Close Roadmap
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* ================= CELEBRATION MODAL WHEN 100% REACHED ================= */}
      {celebrationGoal && (
        <AchievementCelebrationModal
          badge={{
            title: `Goal Achieved: ${celebrationGoal.title}! 🏆`,
            description: `Congratulations! You reached your savings target of ₹${celebrationGoal.target_amount.toLocaleString('en-IN')}. Finny is celebrating with you!`,
            points: 150
          }}
          onClose={() => setCelebrationGoal(null)}
        />
      )}
    </div>
  );
}
