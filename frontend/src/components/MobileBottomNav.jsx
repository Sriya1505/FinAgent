import React from 'react';
import { 
  LayoutDashboard, 
  ReceiptText, 
  PiggyBank, 
  Target, 
  Sparkles, 
  Menu 
} from 'lucide-react';

export default function MobileBottomNav({ 
  activeTab, 
  setActiveTab, 
  onOpenMore 
}) {
  const primaryTabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'transactions', label: 'Transactions', icon: ReceiptText },
    { id: 'budgets', label: 'Budgets', icon: PiggyBank },
    { id: 'savings', label: 'Goals', icon: Target },
    { id: 'insights', label: 'Insights', icon: Sparkles }
  ];

  const isMoreActive = ['assistant', 'evaluation', 'report'].includes(activeTab);

  return (
    <nav 
      aria-label="Mobile Navigation" 
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--color-surface)]/95 backdrop-blur-md border-t border-[var(--color-border)] shadow-sm pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1 px-2 transition-all"
    >
      <div className="flex items-center justify-around max-w-md mx-auto">
        {primaryTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center flex-1 min-h-[48px] py-1 px-1 rounded-xl transition-all cursor-pointer relative ${
                isActive 
                  ? 'text-[var(--color-text-main)] bg-[var(--color-sidebar)] font-medium' 
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]'
              }`}
            >
              {/* Active Indicator */}
              {isActive && (
                <span className="absolute -top-1 w-8 h-1 rounded-full bg-[var(--color-primary)]" />
              )}
              <Icon 
                className={`w-5 h-5 transition-transform ${
                  isActive 
                    ? 'text-[var(--color-text-main)] scale-110' 
                    : 'text-[var(--color-text-secondary)]'
                }`} 
              />
              <span className="text-[10px] tracking-tight mt-0.5 font-medium leading-none">
                {tab.label}
              </span>
            </button>
          );
        })}

        {/* 'More' Button for secondary tabs & profile */}
        <button
          onClick={onOpenMore}
          className={`flex flex-col items-center justify-center flex-1 min-h-[48px] py-1 px-1 rounded-xl transition-all cursor-pointer relative ${
            isMoreActive 
              ? 'text-[var(--color-text-main)] bg-[var(--color-sidebar)] font-medium' 
              : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]'
          }`}
        >
          {isMoreActive && (
            <span className="absolute -top-1 w-8 h-1 rounded-full bg-[var(--color-primary)]" />
          )}
          <div className="relative">
            <Menu 
              className={`w-5 h-5 transition-transform ${
                isMoreActive 
                  ? 'text-[var(--color-text-main)] scale-110' 
                  : 'text-[var(--color-text-secondary)]'
              }`} 
            />
            {isMoreActive && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[var(--color-primary)] ring-2 ring-[var(--color-surface)]" />
            )}
          </div>
          <span className="text-[10px] tracking-tight mt-0.5 font-medium leading-none">
            More
          </span>
        </button>
      </div>
    </nav>
  );
}
