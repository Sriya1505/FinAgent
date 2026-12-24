import React from 'react';
import { Plus, UploadCloud, Calendar, LogIn, LogOut, ShieldCheck, Activity, Sparkles, Menu } from 'lucide-react';

export default function Header({ 
  title, 
  subtitle, 
  onAddTx, 
  onUploadCsv, 
  currentUser, 
  onOpenAuth, 
  onLogout,
  onOpenCalendar,
  onToggleMobileMenu
}) {
  const currentMonth = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const getInitials = (name) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <header className="bg-[var(--color-surface)]/95 backdrop-blur-md border-b border-[var(--color-border)] px-4 sm:px-8 py-3 sm:py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 sticky top-0 z-30 shadow-xs print:hidden">
      {/* Mobile Sticky Top Brand Row (< 768px) */}
      <div className="flex items-center justify-between w-full md:hidden pb-2.5 border-b border-[var(--color-border)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[var(--color-primary)] border border-[var(--color-border-strong)] flex items-center justify-center text-[var(--color-text-main)] shrink-0">
            <svg className="w-4 h-4 text-[var(--color-text-main)]" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M5 4h14a1 1 0 011 1v2.2a1 1 0 01-1 1H9.2v2.8h7.6a1 1 0 011 1v2.2a1 1 0 01-1 1H9.2V20H5V4z" fill="currentColor"/>
            </svg>
          </div>
          <div>
            <h1 className="font-heading font-bold text-[var(--color-text-main)] text-base tracking-tight leading-tight">FinAgent</h1>
            <p className="text-[10px] text-[var(--color-text-secondary)] font-medium tracking-wide leading-none">Personal Finance Agent</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {currentUser && (
            <div 
              className="w-8 h-8 rounded-lg bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[var(--color-text-main)] flex items-center justify-center font-semibold text-xs shrink-0 cursor-pointer"
              onClick={() => onOpenAuth && onOpenAuth('login')}
              title={currentUser.name}
            >
              {getInitials(currentUser.name)}
            </div>
          )}
          {onToggleMobileMenu && (
            <button
              onClick={onToggleMobileMenu}
              className="p-2 min-w-[44px] min-h-[44px] text-[var(--color-text-main)] hover:bg-[var(--color-sidebar)] rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] flex items-center justify-center cursor-pointer transition-colors"
              aria-label="Open Navigation Menu"
            >
              <Menu className="w-5 h-5 text-[var(--color-text-main)]" />
            </button>
          )}
        </div>
      </div>

      {/* Page Title & Subtitle */}
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="text-xl sm:text-2xl font-heading font-bold text-[var(--color-text-main)] tracking-tight truncate">
            {title}
          </h2>
        </div>
        {subtitle && <p className="text-xs text-[var(--color-text-secondary)] mt-0.5 font-normal truncate">{subtitle}</p>}
      </div>

      {/* Header Actions Row (Wrapping / Responsive Stacking) */}
      <div className="flex items-center flex-wrap gap-2 w-full md:w-auto">
        {/* Interactive Month & Date Calendar Trigger */}
        <button
          type="button"
          onClick={onOpenCalendar}
          className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 bg-[var(--color-accent-sky)] hover:bg-[#C6E4FF] text-[var(--color-text-main)] text-xs font-medium rounded-xl border border-[var(--color-border)] transition-all cursor-pointer group"
          title="Click to view interactive Calendar & Date details"
        >
          <Calendar className="w-3.5 h-3.5 text-[var(--color-text-main)] group-hover:scale-110 transition-transform" />
          <span>{currentMonth}</span>
          <span className="text-[10px] text-[var(--color-text-secondary)] bg-[var(--color-surface)] px-1.5 py-0.5 rounded border border-[var(--color-border)] hidden sm:inline">
            Calendar →
          </span>
        </button>

        {/* Upload Documents button */}
        <button
          onClick={onUploadCsv}
          className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[var(--color-text-main)] bg-[var(--color-surface)] hover:bg-[var(--color-sidebar)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] rounded-xl transition-all cursor-pointer"
        >
          <UploadCloud className="w-4 h-4 text-[var(--color-text-secondary)]" />
          <span>Upload</span>
        </button>

        {/* Add Transaction button - Soft Pastel Primary */}
        <button
          onClick={onAddTx}
          className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-[var(--color-primary-text)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] rounded-xl transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Transaction</span>
        </button>

        {/* User Auth Section (Desktop only; on mobile, available in top bar & drawer) */}
        <div className="hidden md:flex pl-2 border-l border-[var(--color-border)] items-center gap-2">
          {currentUser ? (
            <div className="flex items-center gap-2">
              <div 
                className="flex items-center gap-2.5 px-3 py-1 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-xl cursor-pointer hover:bg-[var(--color-sidebar)] transition-colors"
                onClick={() => onOpenAuth('login')}
                title="Account Settings"
              >
                <div className="w-6 h-6 rounded-lg bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[var(--color-text-main)] flex items-center justify-center font-semibold text-[10px]">
                  {getInitials(currentUser.name)}
                </div>
                <div className="text-left hidden lg:block">
                  <span className="text-xs font-medium text-[var(--color-text-main)] block leading-tight">{currentUser.name}</span>
                  <span className="text-[10px] text-[var(--color-text-secondary)] block leading-none">{currentUser.email}</span>
                </div>
              </div>

              <button
                onClick={onLogout}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[var(--color-outflow)] bg-[var(--color-accent-peach)] hover:bg-[#FFD4C9] border border-[var(--color-border)] rounded-xl transition-colors min-h-[38px] cursor-pointer"
                title="Sign out of your account"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onOpenAuth('login')}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[var(--color-text-main)] bg-[var(--color-surface)] hover:bg-[var(--color-sidebar)] border border-[var(--color-border)] rounded-xl transition-colors min-h-[38px] cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[var(--color-text-secondary)]" />
                <span>Sign In</span>
              </button>
              <button
                onClick={() => onOpenAuth('signup')}
                className="flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium text-[var(--color-primary-text)] bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] rounded-xl transition-all min-h-[38px] cursor-pointer"
              >
                <span>Sign Up</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
