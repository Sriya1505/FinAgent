import React from 'react';
import { 
  LayoutDashboard, 
  ReceiptText, 
  PiggyBank, 
  Target, 
  Sparkles, 
  BotMessageSquare, 
  FileText, 
  LogOut, 
  LogIn, 
  Cpu,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Sidebar({ 
  activeTab, 
  setActiveTab, 
  currentUser, 
  onOpenAuth, 
  onLogout,
  mobileOpen = false,
  setMobileOpen
}) {
  const menuItems = [
    { 
      id: 'dashboard', 
      label: 'Dashboard', 
      icon: LayoutDashboard 
    },
    { 
      id: 'transactions', 
      label: 'Transactions', 
      icon: ReceiptText 
    },
    { 
      id: 'budgets', 
      label: 'Budgets & Finny', 
      icon: PiggyBank
    },
    { 
      id: 'savings', 
      label: 'Savings Goals', 
      icon: Target 
    },
    { 
      id: 'insights', 
      label: 'AI Insights', 
      icon: Sparkles
    },
    { 
      id: 'assistant', 
      label: 'Finny AI Frontier', 
      icon: BotMessageSquare
    },
    { 
      id: 'evaluation', 
      label: 'Neural Engine', 
      icon: Cpu
    },
    { 
      id: 'report', 
      label: 'Financial Report', 
      icon: FileText 
    }
  ];

  const handleTabClick = (item) => {
    setActiveTab(item.id);
    if (setMobileOpen) {
      setMobileOpen(false);
    }
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const renderNavContent = (isMobile = false) => (
    <>
      {/* Brand Header */}
      <div className="p-5 sm:p-6 border-b border-[var(--color-border)] relative flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)] border border-[var(--color-border-strong)] flex items-center justify-center text-[var(--color-text-main)] shrink-0">
            <svg className="w-5 h-5 text-[var(--color-text-main)]" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M5 4h14a1 1 0 011 1v2.2a1 1 0 01-1 1H9.2v2.8h7.6a1 1 0 011 1v2.2a1 1 0 01-1 1H9.2V20H5V4z" fill="currentColor"/>
            </svg>
          </div>
          <div>
            <h1 className="font-heading font-bold text-[var(--color-text-main)] text-lg tracking-tight">FinAgent</h1>
            <p className="text-[11px] text-[var(--color-text-secondary)] font-medium tracking-wide">Personal Finance Agent</p>
          </div>
        </div>

        {isMobile && setMobileOpen && (
          <button
            onClick={() => setMobileOpen(false)}
            className="p-2 min-w-[44px] min-h-[44px] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] rounded-xl hover:bg-[var(--color-surface)] transition-colors flex items-center justify-center"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-3 space-y-1.5 overflow-y-auto">
        {menuItems.map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => handleTabClick(item)}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-medium transition-all relative group cursor-pointer min-h-[44px] ${
                isActive
                  ? 'bg-[var(--color-primary)] text-[var(--color-text-main)] border border-[var(--color-border-strong)] font-medium'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface)] border border-transparent hover:border-[var(--color-border)]'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 transition-colors ${isActive ? 'text-[var(--color-text-main)]' : 'text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-main)]'}`} />
                <span className="text-sm md:text-xs">{item.label}</span>
              </div>
              
              {item.badge && (
                <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${
                  isActive ? 'bg-[var(--color-surface)] text-[var(--color-text-main)] border border-[var(--color-border)]' : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border border-[var(--color-border)]'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User Profile Footer */}
      <div className="p-4 border-t border-[var(--color-border)] bg-[var(--color-sidebar)] pb-[max(1rem,env(safe-area-inset-bottom))]">
        {currentUser ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] flex items-center justify-center text-[var(--color-text-main)] font-semibold text-xs shrink-0">
                {getInitials(currentUser.name)}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--color-text-main)] truncate">{currentUser.name}</p>
                <p className="text-[10px] text-[var(--color-text-secondary)] truncate">{currentUser.email}</p>
              </div>
            </div>

            <button
              onClick={() => {
                if (setMobileOpen) setMobileOpen(false);
                onLogout();
              }}
              className="p-2 text-[var(--color-text-secondary)] hover:text-[var(--color-outflow)] hover:bg-[var(--color-accent-peach)] rounded-lg transition-colors border border-transparent hover:border-[var(--color-border)] cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
              title="Logout"
              aria-label="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => {
              if (setMobileOpen) setMobileOpen(false);
              onOpenAuth('login');
            }}
            className="w-full py-3 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-primary-text)] rounded-xl text-xs font-medium transition-all flex items-center justify-center gap-2 border border-[var(--color-border-strong)] cursor-pointer min-h-[44px]"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In / Sign Up</span>
          </button>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* 1. Desktop Persistent Sidebar (>= 768px) - Untouched Layout */}
      <aside className="hidden md:flex w-64 bg-[var(--color-sidebar)] text-[var(--color-text-main)] flex-col shrink-0 min-h-screen border-r border-[var(--color-border)] relative z-20 print:hidden">
        {renderNavContent(false)}
      </aside>

      {/* 2. Mobile Slide-in Drawer with Backdrop (< 768px) */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex print:hidden">
            {/* Soft Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#28254A]/30 backdrop-blur-sm"
              aria-hidden="true"
            />

            {/* Slide-In Drawer */}
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 250 }}
              className="relative w-72 max-w-[85vw] h-full bg-[var(--color-sidebar)] text-[var(--color-text-main)] flex flex-col border-r border-[var(--color-border)] shadow-xl z-10"
            >
              {renderNavContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
