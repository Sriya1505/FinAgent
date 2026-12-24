import React from 'react';
import { AlertTriangle, RefreshCw, Home, ShieldAlert } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('FinAgent ErrorBoundary caught an exception:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleHardReset = () => {
    try {
      localStorage.removeItem('finagent_token');
      sessionStorage.removeItem('finagent_token');
    } catch {}
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--color-bg)] bg-cyber-radial cyber-grid-pattern text-[var(--color-text-main)] flex items-center justify-center p-6 font-sans">
          <div className="max-w-md w-full glass-panel-glow border border-[var(--color-border)] rounded-3xl p-8 text-center space-y-6 shadow-2xl relative overflow-hidden">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] flex items-center justify-center text-[#4338CA] shadow-xs">
              <ShieldAlert className="w-8 h-8 animate-pulse text-[#4338CA]" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-black text-[var(--color-text-main)] tracking-tight">FinAgent Telemetry Re-synchronizing</h2>
              <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                The quantum ledger interface encountered a transient rendering event. Your financial records and calculations are safe.
              </p>
              {this.state.error?.message && (
                <div className="mt-3 p-3 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-xl text-[11px] tabular-nums text-[#4338CA] text-left overflow-x-auto max-h-24">
                  {this.state.error.message}
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] border border-[var(--color-border-strong)] text-[var(--color-text-main)] tabular-nums text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reload Page</span>
              </button>
              <button
                type="button"
                onClick={this.handleHardReset}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-sidebar)] hover:bg-[var(--color-sidebar)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] tabular-nums text-xs font-semibold transition-all cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Reset to Home</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
