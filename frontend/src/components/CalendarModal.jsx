import React, { useState, useEffect, useMemo } from 'react';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  X, 
  Plus, 
  TrendingDown, 
  TrendingUp, 
  Wallet, 
  Sparkles, 
  Clock, 
  CheckCircle2, 
  AlertCircle 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../services/api';

export default function CalendarModal({ 
  isOpen, 
  onClose, 
  onAddTxOnDate,
  currentUser 
}) {
  const today = useMemo(() => new Date(), []);
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth()); // 0-indexed
  const [selectedDateStr, setSelectedDateStr] = useState(() => {
    return today.toISOString().split('T')[0];
  });
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);

  // Load transactions when modal opens
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const fetchTxs = async () => {
      setLoading(true);
      try {
        const res = await api.getTransactions();
        if (isMounted) {
          setTransactions(res?.transactions || []);
        }
      } catch (err) {
        console.warn('Failed to load transactions for calendar:', err);
        const fallback = api.handleOfflineFallback('/transactions');
        if (isMounted) {
          setTransactions(fallback?.transactions || []);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchTxs();
    return () => { isMounted = false; };
  }, [isOpen]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Calendar calculations
  const monthName = new Date(currentYear, currentMonth, 1).toLocaleDateString('en-US', { month: 'long' });
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay(); // 0 = Sunday

  // Map transactions by YYYY-MM-DD
  const txMap = useMemo(() => {
    const map = {};
    for (const tx of transactions) {
      const d = String(tx.date || '').slice(0, 10);
      if (!d) continue;
      if (!map[d]) {
        map[d] = { income: 0, expense: 0, items: [] };
      }
      map[d].items.push(tx);
      const amt = Number(tx.amount || 0);
      if (tx.type === 'income') {
        map[d].income += amt;
      } else {
        map[d].expense += amt;
      }
    }
    return map;
  }, [transactions]);

  // Month-level totals
  const currentMonthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
  const monthStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    let activeDays = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      const dStr = `${currentMonthPrefix}-${String(day).padStart(2, '0')}`;
      const dayData = txMap[dStr];
      if (dayData && dayData.items.length > 0) {
        activeDays++;
        income += dayData.income;
        expense += dayData.expense;
      }
    }

    return {
      income,
      expense,
      activeDays,
      zeroSpendDays: daysInMonth - activeDays
    };
  }, [currentMonthPrefix, daysInMonth, txMap]);

  // Selected date details
  const selectedDayData = txMap[selectedDateStr] || { income: 0, expense: 0, items: [] };
  const formattedSelectedDate = useMemo(() => {
    if (!selectedDateStr) return '';
    try {
      const [y, m, d] = selectedDateStr.split('-').map(Number);
      const dateObj = new Date(y, m - 1, d);
      return dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    } catch {
      return selectedDateStr;
    }
  }, [selectedDateStr]);

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(prev => prev - 1);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(prev => prev + 1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
  };

  const handleToday = () => {
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
    setSelectedDateStr(today.toISOString().split('T')[0]);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto bg-[#28254A]/35 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-4xl bg-[var(--color-surface)] border border-[var(--color-border)] rounded-t-3xl sm:rounded-3xl shadow-[0_16px_40px_rgba(40,37,74,0.12)] overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[90vh]"
        >
          {/* Top Bar Header */}
          <div className="p-5 sm:p-6 bg-[var(--color-surface)] border-b border-[var(--color-border)] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] flex items-center justify-center text-[#4338CA] shadow-xs">
                <CalendarIcon className="w-5 h-5 text-[#4338CA]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-[var(--color-text-main)] text-lg tracking-tight">Financial Calendar & Date Inspector</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] tabular-nums font-bold bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)]">
                    Live Telemetry
                  </span>
                </div>
                <p className="text-xs text-[var(--color-text-secondary)] font-medium">Click any date to view inside cashflow, recorded transactions, and daily telemetry</p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] rounded-xl bg-[var(--color-sidebar)] hover:bg-[var(--color-sidebar)] transition-colors cursor-pointer"
              title="Close Calendar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Month Navigation & Summary Strip */}
          <div className="px-6 py-3 bg-[var(--color-bg)] border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
            {/* Month & Year Controller */}
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrevMonth}
                className="p-1.5 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] transition-all cursor-pointer"
                title="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              
              <span className="text-sm font-extrabold text-[var(--color-text-main)] tabular-nums px-3 py-1 bg-[var(--color-accent-sky)] border border-[var(--color-border)] rounded-xl min-w-[150px] text-center">
                {monthName} {currentYear}
              </span>

              <button
                onClick={handleNextMonth}
                className="p-1.5 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] transition-all cursor-pointer"
                title="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={handleToday}
                className="px-2.5 py-1 text-xs tabular-nums font-bold text-[#4338CA] bg-[var(--color-accent-sky)] hover:bg-[#C4E4FF] border border-[var(--color-border)] rounded-xl transition-all ml-1 cursor-pointer"
              >
                Today
              </button>
            </div>

            {/* Quick Month Metrics */}
            <div className="flex items-center gap-4 text-xs tabular-nums">
              <span className="flex items-center gap-1.5 text-[var(--color-inflow)]">
                <span className="w-2 h-2 rounded-full bg-[#269B6C]"></span>
                In: +₹{Number(monthStats.income || 0).toLocaleString('en-IN')}
              </span>
              <span className="flex items-center gap-1.5 text-[var(--color-outflow)]">
                <span className="w-2 h-2 rounded-full bg-[#D95C6E]"></span>
                Out: -₹{Number(monthStats.expense || 0).toLocaleString('en-IN')}
              </span>
              <span className="hidden sm:inline-block text-[var(--color-text-secondary)]">
                Active Days: <strong className="text-[#4338CA]">{monthStats.activeDays}</strong>/{daysInMonth}
              </span>
            </div>
          </div>

          {/* Body: Calendar Grid + Date Inspector */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Left 7 Columns: Monthly Calendar Grid */}
            <div className="lg:col-span-7 space-y-2">
              {/* Day of Week Headers */}
              <div className="grid grid-cols-7 gap-1 text-center tabular-nums text-[11px] font-bold text-[var(--color-text-secondary)] pb-1">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                  <div key={day} className="py-1 uppercase tracking-wider">{day}</div>
                ))}
              </div>

              {/* Day Cells Grid */}
              <div className="grid grid-cols-7 gap-1.5">
                {/* Empty leading padding days */}
                {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                  <div key={`empty-${i}`} className="h-16 sm:h-20 rounded-xl bg-transparent border border-transparent opacity-0 pointer-events-none" />
                ))}

                {/* Actual Month Days */}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const dateStr = `${currentMonthPrefix}-${String(dayNum).padStart(2, '0')}`;
                  const isSelected = selectedDateStr === dateStr;
                  const isToday = today.toISOString().split('T')[0] === dateStr;
                  const dataForDay = txMap[dateStr];
                  const hasIncome = dataForDay && dataForDay.income > 0;
                  const hasExpense = dataForDay && dataForDay.expense > 0;
                  const txCount = dataForDay ? dataForDay.items.length : 0;

                  return (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => setSelectedDateStr(dateStr)}
                      className={`h-16 sm:h-20 p-1.5 rounded-xl border flex flex-col justify-between text-left transition-all relative overflow-hidden cursor-pointer ${
                        isSelected 
                          ? 'bg-[var(--color-accent-sky)] border-[var(--color-border)] shadow-xs ring-1 ring-cyan-400' 
                          : isToday
                            ? 'bg-[var(--color-bg)] border-[var(--color-border)] hover:border-[var(--color-border-strong)]'
                            : 'bg-[var(--color-bg)] border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-sidebar)]'
                      }`}
                    >
                      {/* Top row: day number + today pill */}
                      <div className="flex items-center justify-between w-full">
                        <span className={`text-xs tabular-nums font-bold ${
                          isSelected ? 'text-[var(--color-text-main)]' : isToday ? 'text-[#4338CA]' : 'text-[var(--color-text-secondary)]'
                        }`}>
                          {dayNum}
                        </span>
                        {isToday && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#7B6FE0] shadow-xs animate-pulse" />
                        )}
                      </div>

                      {/* Cashflow Indicators */}
                      <div className="w-full space-y-0.5">
                        {hasExpense && (
                          <div className="text-[9px] tabular-nums font-bold text-[var(--color-outflow)] truncate leading-none">
                            -₹{Number(dataForDay.expense || 0).toLocaleString('en-IN')}
                          </div>
                        )}
                        {hasIncome && (
                          <div className="text-[9px] tabular-nums font-bold text-[var(--color-inflow)] truncate leading-none">
                            +₹{Number(dataForDay.income || 0).toLocaleString('en-IN')}
                          </div>
                        )}
                        {!hasIncome && !hasExpense && (
                          <div className="text-[9px] text-slate-600 tabular-nums leading-none">
                            —
                          </div>
                        )}
                      </div>

                      {/* Transaction Count Badge */}
                      {txCount > 0 && (
                        <div className="flex items-center gap-1">
                          {hasExpense && <span className="w-1 h-1 rounded-full bg-[#D95C6E]"></span>}
                          {hasIncome && <span className="w-1 h-1 rounded-full bg-[#269B6C]"></span>}
                          <span className="text-[8px] tabular-nums text-[var(--color-text-secondary)]">{txCount} tx</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right 5 Columns: Selected Date Details Inspector ("See Inside") */}
            <div className="lg:col-span-5 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                {/* Header for Selected Date */}
                <div className="border-b border-[var(--color-border)] pb-3">
                  <div className="flex items-center gap-2 text-[#4338CA] text-xs tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Selected Date Telemetry</span>
                  </div>
                  <h4 className="text-base font-black text-[var(--color-text-main)] mt-1">{formattedSelectedDate}</h4>
                  <p className="text-[11px] text-[var(--color-text-secondary)] tabular-nums mt-0.5">Date Key: {selectedDateStr}</p>
                </div>

                {/* Day Summary Cards */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-3 rounded-xl bg-[var(--color-accent-mint)] border border-[#B2E3CA]">
                    <span className="text-[10px] tabular-nums text-[var(--color-inflow)] block uppercase font-bold">Inflow</span>
                    <span className="text-sm font-black text-[var(--color-text-main)] tabular-nums">+₹{Number(selectedDayData.income || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-accent-peach)] border border-[#F2BEB0]">
                    <span className="text-[10px] tabular-nums text-[var(--color-outflow)] block uppercase font-bold">Outflow</span>
                    <span className="text-sm font-black text-[var(--color-text-main)] tabular-nums">-₹{Number(selectedDayData.expense || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>

                {/* Inside Transactions List for this Date */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[var(--color-text-secondary)] tabular-nums">
                      Recorded Transactions ({selectedDayData.items.length})
                    </span>
                    <span className="text-[10px] tabular-nums text-[#4338CA]">
                      Net: ₹{Number((selectedDayData.income || 0) - (selectedDayData.expense || 0)).toLocaleString('en-IN')}
                    </span>
                  </div>

                  {selectedDayData.items.length > 0 ? (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {selectedDayData.items.map((tx, idx) => (
                        <div
                          key={tx.transaction_id || idx}
                          className="p-2.5 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[var(--color-text-main)] truncate">{tx.description}</p>
                            <span className="text-[10px] tabular-nums text-[#4338CA] bg-[var(--color-accent-sky)] px-1.5 py-0.5 rounded border border-[var(--color-border)]">
                              {tx.category}
                            </span>
                          </div>
                          <span className={`text-xs tabular-nums font-black shrink-0 ${
                            tx.type === 'income' ? 'text-[var(--color-inflow)]' : 'text-[var(--color-outflow)]'
                          }`}>
                            {tx.type === 'income' ? '+' : '-'}₹{Number(tx.amount || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-6 rounded-xl bg-[var(--color-bg)] border border-dashed border-[var(--color-border)] text-center space-y-1.5">
                      <CheckCircle2 className="w-6 h-6 text-[#4338CA] mx-auto" />
                      <p className="text-xs font-bold text-[var(--color-text-main)]">No transactions on this date</p>
                      <p className="text-[11px] text-[var(--color-text-secondary)] leading-tight">
                        Zero spending recorded. Your budget was 100% preserved for this day!
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Button: Add Transaction for this exact date */}
              <div className="pt-2 border-t border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onAddTxOnDate) {
                      onAddTxOnDate(selectedDateStr);
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] text-[var(--color-text-main)] tabular-nums font-bold text-xs transition-all shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Record Transaction on {selectedDateStr}</span>
                </button>
              </div>
            </div>

          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
