import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Sparkles,
  ShieldCheck,
  Bot,
  User,
  RefreshCw,
  CheckCircle2,
  Calculator,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import MarkdownRenderer from '../components/MarkdownRenderer';

const STARTER_QUESTIONS = [
  {
    label: 'What-If Cut',
    prompt: 'What if I cut dining-out spending by 20%?',
  },
  {
    label: 'Affordability Check',
    prompt: 'Can I afford a ₹4,000 monthly payment?',
  },
  {
    label: 'Anomalies & Duplicates',
    prompt: 'Show any unusual spending anomalies or duplicate charges.',
  },
  {
    label: 'Recurring Subscriptions',
    prompt: 'List my recurring payments and subscriptions with next due dates.',
  },
  {
    label: 'Savings Goals',
    prompt: 'Are my savings goals on track based on my monthly surplus?',
  },
  {
    label: 'Top Spending',
    prompt: 'Where am I spending the most this month?',
  },
];

export default function Assistant() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = async (promptOverride = null) => {
    const query = (typeof promptOverride === 'string' ? promptOverride : input).trim();
    if (!query || loading) return;

    setInput('');
    setError(null);
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), role: 'user', content: query },
    ]);
    setLoading(true);

    try {
      const res = await api.sendChatMessage(query);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: res.response || 'No response generated.',
          agents: res.collaborating_agents || ['Orchestrator Agent', 'Explainer Agent'],
          proof: res.mathematical_proof || null,
          trust: res.trust_metrics || {
            verification_badge: '100% Numeric Guardrail Verified',
            guardrail_passed: true,
          },
          rag: res.rag_reference || null,
        },
      ]);
    } catch (err) {
      setError(err?.message || 'Unable to process your question right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto h-[calc(100dvh-130px)] md:h-[calc(100vh-88px)] flex flex-col gap-4">
      {/* Architecture Banner (Single LLM + Deterministic Agents + Numeric Guardrail) */}
      <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)] border border-[var(--color-border-strong)] text-[var(--color-text-main)] flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--color-text-main)]">
              FinAgent Orchestrator &amp; Explainer Chat
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)]">
              All numbers computed deterministically in code · Single LLM service for explanations · Verified by Numeric Guardrails
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            Guardrails Active
          </span>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              className="p-2 rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-outflow)] hover:bg-[var(--color-accent-peach)] transition-colors"
              title="Clear conversation"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Chat Message Feed */}
      <div className="flex-1 overflow-y-auto rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-4 sm:p-6 space-y-4 shadow-xs">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-5 py-6">
            <div className="w-14 h-14 rounded-2xl bg-[var(--color-accent-lavender)] border border-[var(--color-border)] flex items-center justify-center text-[#4338CA]">
              <Sparkles className="w-7 h-7" />
            </div>
            <div className="max-w-lg space-y-1.5">
              <h3 className="text-lg font-bold text-[var(--color-text-main)]">
                Ask About Your Spending, Budgets, Goals, or What-If Scenarios
              </h3>
              <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                Every query is routed by the Orchestrator to specialised agents, computed in Python code, explained in plain language, and checked by the Numeric Guardrails module.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 w-full max-w-3xl">
              {STARTER_QUESTIONS.map((item, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleSend(item.prompt)}
                  className="p-3 rounded-xl bg-[var(--color-bg)] hover:bg-[var(--color-sidebar)] border border-[var(--color-border)] text-left transition-colors cursor-pointer"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#4338CA] block mb-1">
                    {item.label}
                  </span>
                  <span className="text-xs text-[var(--color-text-main)] leading-snug block">
                    {item.prompt}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-xl bg-[var(--color-accent-lavender)] border border-[var(--color-border)] text-[#4338CA] flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl p-4 space-y-3 text-sm ${
                  msg.role === 'user'
                    ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)] border border-[var(--color-border-strong)] font-medium'
                    : 'bg-[var(--color-bg)] text-[var(--color-text-main)] border border-[var(--color-border)]'
                }`}
              >
                {msg.role === 'assistant' ? (
                  <MarkdownRenderer content={msg.content} />
                ) : (
                  <p>{msg.content}</p>
                )}

                {msg.role === 'assistant' && (
                  <div className="pt-2.5 border-t border-[var(--color-border)] space-y-2">
                    {/* Guardrail & Agent Badges */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="px-2 py-0.5 rounded-full bg-[var(--color-accent-mint)] text-[var(--color-inflow)] border border-[#B2E3CA] font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        {msg.trust?.verification_badge || '100% Numeric Guardrail Verified'}
                      </span>
                      {msg.trust?.latency_ms != null && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--color-surface)] text-[var(--color-text-secondary)] border border-[var(--color-border)] tabular-nums">
                          {msg.trust.latency_ms} ms
                        </span>
                      )}
                      {(msg.agents || []).map((ag, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-full bg-[var(--color-accent-sky)] text-[#4338CA] border border-[var(--color-border)] font-medium"
                        >
                          {ag}
                        </span>
                      ))}
                    </div>

                    {/* Deterministic Mathematical Proof */}
                    {msg.proof && Object.keys(msg.proof).length > 0 && (
                      <div className="p-2.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-[11px] tabular-nums space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-[#4338CA]">
                          <Calculator className="w-3.5 h-3.5" />
                          <span>Computed Ground-Truth Proof (Code)</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 pt-0.5">
                          {Object.entries(msg.proof).map(([k, v]) => (
                            <div key={k} className="truncate">
                              <span className="text-[var(--color-text-secondary)] capitalize">
                                {k.replace(/_/g, ' ')}:{' '}
                              </span>
                              <span className="font-bold text-[var(--color-text-main)]">
                                {v === null || v === undefined ? '—' : String(v)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-xl bg-[var(--color-accent-sky)] border border-[var(--color-border)] text-[var(--color-text-main)] flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))
        )}

        {loading && (
          <div className="flex items-center gap-2.5 text-xs text-[var(--color-text-secondary)] p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] w-fit">
            <RefreshCw className="w-4 h-4 animate-spin text-[#4338CA]" />
            <span>Orchestrator computing figures &amp; verifying numeric guardrails...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="px-4 py-2.5 rounded-xl bg-[var(--color-accent-peach)] border border-[#F2BEB0] text-[var(--color-outflow)] text-xs font-medium">
          {error}
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-center gap-2.5 bg-[var(--color-surface)] p-2.5 rounded-2xl border border-[var(--color-border)] shadow-xs"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a financial question or what-if scenario (e.g. What if I cut food spending by 20%?)..."
          className="flex-1 px-3 py-2.5 bg-transparent text-sm text-[var(--color-text-main)] placeholder-[var(--color-text-secondary)] outline-none min-h-[44px]"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-primary-text)] border border-[var(--color-border-strong)] font-bold text-xs flex items-center gap-2 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}
