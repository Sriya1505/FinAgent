import React from 'react';
import { X, Receipt } from 'lucide-react';

export default function CategoryTransactionsModal({
  isOpen,
  onClose,
  category,
  transactions = [],
}) {
  if (!isOpen || !category) return null;

  const matching = (transactions || []).filter(
    (t) => String(t.category || '').toLowerCase() === String(category).toLowerCase()
  );
  const total = matching.reduce((acc, t) => acc + Number(t.amount || 0), 0);

  return (
    <div className="fixed inset-0 z-50 bg-[#28254A]/35 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-t-3xl sm:rounded-3xl w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden shadow-lg">
        <div className="p-5 border-b border-[var(--color-border)] bg-[var(--color-bg)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[#4338CA] flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--color-text-main)]">{category}</h3>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                {matching.length} transaction(s) · Total ₹{total.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-sidebar)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto divide-y divide-[var(--color-border)]">
          {matching.length === 0 ? (
            <p className="text-xs text-[var(--color-text-secondary)] text-center py-8">
              No transactions found in this category.
            </p>
          ) : (
            matching.map((tx, i) => (
              <div key={tx.transaction_id || i} className="py-3 flex items-center justify-between gap-3 text-xs tabular-nums">
                <div className="min-w-0">
                  <p className="font-bold text-[var(--color-text-main)] truncate">{tx.description}</p>
                  <p className="text-[11px] text-[var(--color-text-secondary)]">{tx.date}</p>
                </div>
                <span
                  className={`font-bold shrink-0 ${
                    tx.type === 'income' ? 'text-[var(--color-inflow)]' : 'text-[var(--color-outflow)]'
                  }`}
                >
                  {tx.type === 'income' ? '+' : '-'}₹{Number(tx.amount || 0).toLocaleString('en-IN')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
