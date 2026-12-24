import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  Sparkles, 
  Target, 
  Flame, 
  CheckCircle2,
  Clock,
  Info
} from 'lucide-react';

export default function ChallengeCalendarView({ 
  challenges = [], 
  streakDays = 1,
  onSelectDate 
}) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDayNum, setSelectedDayNum] = useState(new Date().getDate());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const safeChallenges = Array.isArray(challenges) ? challenges : (challenges?.challenges || []);
  const activeDaily = safeChallenges.filter(c => c.category === 'daily' && c.status === 'active');
  const activeWeekly = safeChallenges.filter(c => c.category === 'weekly' && c.status === 'active');
  const activeMonthly = safeChallenges.filter(c => c.category === 'monthly' && c.status === 'active');

  const milestones = [3, 7, 14, 30, 60, 100];
  const nextMilestone = milestones.find(m => m > streakDays) || 100;

  return (
    <div className="glass-panel-glow hud-corner p-6 sm:p-7 rounded-3xl border border-[var(--color-border)] space-y-5 bg-[var(--color-surface)] tabular-nums text-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[#4338CA] flex items-center justify-center">
            <CalendarIcon className="w-5 h-5 text-[#4338CA]" />
          </div>
          <div>
            <h3 className="font-extrabold text-[var(--color-text-main)] text-base font-sans">
              Financial Challenge Calendar & Streaks
            </h3>
            <p className="text-[var(--color-text-secondary)] text-[11px]">
              Track daily habits, weekly missions and monthly discipline milestones
            </p>
          </div>
        </div>

        {/* Streak Flame Pill */}
        <div className="flex items-center gap-2 bg-[var(--color-bg)] px-4 py-2 rounded-2xl border border-[#EBD89B] text-[var(--color-warning-text)] font-bold">
          <Flame className="w-4 h-4 fill-amber-400 text-[var(--color-warning-text)] animate-pulse" />
          <span>{streakDays} Day Discipline Streak!</span>
          <span className="text-[10px] text-[var(--color-text-secondary)]">(Next Milestone: {nextMilestone}d)</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar Grid (2 cols) */}
        <div className="lg:col-span-2 space-y-3">
          {/* Calendar Month Switcher */}
          <div className="flex items-center justify-between px-2">
            <span className="text-sm font-black text-[var(--color-text-main)] font-sans">
              {monthNames[month]} {year}
            </span>
            <div className="flex items-center gap-1">
              <button 
                onClick={prevMonth}
                className="p-1.5 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button 
                onClick={nextMonth}
                className="p-1.5 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Days of week */}
          <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold text-[var(--color-text-secondary)] uppercase">
            <span>Sun</span>
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
          </div>

          {/* Day Numbers */}
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {Array.from({ length: firstDayIndex }).map((_, i) => (
              <div key={`empty-${i}`} className="p-2.5 rounded-xl bg-transparent"></div>
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const isToday = day === new Date().getDate() && month === new Date().getMonth();
              const isSelected = day === selectedDayNum;
              const isStreakDay = isToday || (day < new Date().getDate() && day >= (new Date().getDate() - streakDays));

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDayNum(day)}
                  className={`p-2 sm:p-2.5 rounded-xl border transition-all text-xs tabular-nums relative flex flex-col items-center justify-center cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)] border-[var(--color-border)] font-extrabold shadow-xs'
                      : isToday
                      ? 'bg-[var(--color-accent-sky)] border-[var(--color-border)] text-[#4338CA] font-bold'
                      : isStreakDay
                      ? 'bg-[var(--color-surface)] border-[#EBD89B] text-[var(--color-warning-text)]'
                      : 'bg-[var(--color-bg)] border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]'
                  }`}
                >
                  <span>{day}</span>
                  {isStreakDay && !isSelected && (
                    <span className="w-1 h-1 rounded-full bg-[#D99B26] mt-0.5"></span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Quests & Timeline */}
        <div className="p-4 rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[var(--color-border)]">
            <span className="font-bold text-[var(--color-text-main)] text-xs">
              Missions for Day {selectedDayNum}
            </span>
            <span className="text-[10px] text-[#4338CA]">
              {monthNames[month]} {selectedDayNum}, {year}
            </span>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {activeDaily.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold text-[#4338CA] block">Daily Sprints:</span>
                {activeDaily.map(c => (
                  <div key={c.id} className="p-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] flex items-center justify-between text-[11px]">
                    <span className="truncate max-w-[150px]">{c.icon} {c.title}</span>
                    <span className="text-[#4338CA] font-bold">{c.progress_pct}%</span>
                  </div>
                ))}
              </div>
            )}

            {activeWeekly.length > 0 && (
              <div className="space-y-1 pt-1">
                <span className="text-[10px] uppercase font-bold text-[#4338CA] block">Weekly Quests:</span>
                {activeWeekly.map(c => (
                  <div key={c.id} className="p-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] flex items-center justify-between text-[11px]">
                    <span className="truncate max-w-[150px]">{c.icon} {c.title}</span>
                    <span className="text-[#4338CA] font-bold">{c.progress_pct}%</span>
                  </div>
                ))}
              </div>
            )}

            {activeMonthly.length > 0 && (
              <div className="space-y-1 pt-1">
                <span className="text-[10px] uppercase font-bold text-[#5243A8] block">Monthly Campaign:</span>
                {activeMonthly.map(c => (
                  <div key={c.id} className="p-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] flex items-center justify-between text-[11px]">
                    <span className="truncate max-w-[150px]">{c.icon} {c.title}</span>
                    <span className="text-[#5243A8] font-bold">{c.progress_pct}%</span>
                  </div>
                ))}
              </div>
            )}

            {activeDaily.length === 0 && activeWeekly.length === 0 && activeMonthly.length === 0 && (
              <p className="text-[var(--color-text-secondary)] text-[11px] italic text-center py-4">
                No active challenges scheduled for this date. Accept a quest from the catalog below!
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
