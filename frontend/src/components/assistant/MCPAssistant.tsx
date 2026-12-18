import React, { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageSquareText, X, Send, Sparkles, Database, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { useDatasetStore } from '../../stores/useDatasetStore';
import { queryMCPAssistant } from '../../services/api';
import { AssistantMessage } from '../../types';

const SUGGESTIONS_BY_ROUTE: Record<string, string[]> = {
  '/dashboard': [
    'What is Nipah virus?',
    'What is encephalitis?',
    'What does this graph represent?',
  ],
  '/upload': [
    'Why did my upload fail?',
    'Summarize my dataset quality.',
    'What is Nipah virus?',
  ],
  '/analysis': [
    'What does this graph represent?',
    'What is temporal holdout?',
    'What is an antibody?',
  ],
  '/explorer': [
    'Explain this anatomical structure.',
    'What is an antibody?',
    'What is encephalitis?',
  ],
  '/reports': [
    'Summarize my dataset quality.',
    'What is temporal holdout?',
    'What is Nipah virus?',
  ],
};

export const MCPAssistant: React.FC = () => {
  const location = useLocation();
  const { assistantOpen, setAssistantOpen, backendOnline } = useAppStore();
  const getSummary = useDatasetStore((s) => s.getSummary);
  const syntheticEvalResult = useDatasetStore((s) => s.syntheticEvalResult);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'I am the BioScope read-only research assistant. I retrieve verified WHO Nipah facts, glossary definitions, dataset metadata, and chart explanations. No predictive or pathogen-optimization tools exist here.',
      toolUsed: 'system_init',
      source: 'BioScope MCP Read-Only Registry',
      mode: 'mcp_local',
      timestamp: new Date().toISOString(),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, assistantOpen]);

  // Hide floating bubble inside immersive explorer (explorer provides its own minimal control)
  const isExplorer = location.pathname.startsWith('/explorer');

  const routeKey =
    Object.keys(SUGGESTIONS_BY_ROUTE).find((k) => location.pathname.startsWith(k)) || '/dashboard';
  const suggestions = SUGGESTIONS_BY_ROUTE[routeKey];

  const handleSend = async (textToSend?: string) => {
    const q = (textToSend ?? input).trim();
    if (!q || loading) return;
    setInput('');
    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: q,
      mode: 'mcp_local',
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);
    try {
      const res = await queryMCPAssistant(q, routeKey, getSummary(), syntheticEvalResult);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          toolUsed: res.toolUsed,
          source: res.source,
          mode: res.mode,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!assistantOpen && !isExplorer && (
        <button
          onClick={() => setAssistantOpen(true)}
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-ink text-white border border-line/20 shadow-lg hover:bg-accent transition-colors text-xs font-medium"
          aria-label="Open MCP Research Assistant"
        >
          <MessageSquareText className="w-4 h-4" />
          <span className="hidden sm:inline">MCP Assistant</span>
        </button>
      )}

      {assistantOpen && (
        <div
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-50 w-[min(92vw,390px)] h-[min(70vh,540px)] bg-surface border border-line rounded-xl shadow-2xl flex flex-col overflow-hidden"
          role="dialog"
          aria-label="BioScope MCP Research Assistant"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-line bg-canvas flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded bg-accent-subtle text-accent flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-heading font-semibold text-sm text-ink truncate">
                  Research Assistant
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-muted">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      backendOnline ? 'bg-accent' : 'bg-amber-500'
                    }`}
                  />
                  {backendOnline ? 'MCP Server Online' : 'Local Glossary Fallback'}
                </div>
              </div>
            </div>
            <button
              onClick={() => setAssistantOpen(false)}
              className="p-1.5 rounded text-muted hover:text-ink hover:bg-line/50 transition-colors"
              aria-label="Close assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Read-only notice */}
          <div className="px-3.5 py-2 bg-accent-subtle/60 border-b border-line flex items-center gap-2 text-[11px] text-ink/80">
            <ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0" />
            <span>Read-only educational MCP tools · Context: {routeKey}</span>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-surface">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] px-3 py-2 rounded-lg text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-accent text-white'
                      : 'bg-canvas border border-line text-ink'
                  }`}
                >
                  {m.content}
                </div>
                {m.role === 'assistant' && m.toolUsed && (
                  <div className="mt-1 flex items-center gap-2 text-[10px] font-mono text-muted px-1">
                    <Database className="w-2.5 h-2.5" />
                    <span>{m.toolUsed}</span>
                    <span>·</span>
                    <span>{m.mode === 'mcp_backend' ? 'server' : 'local'}</span>
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="text-xs text-muted font-mono px-2">Retrieving read-only entry…</div>
            )}
          </div>

          {/* Suggestions */}
          <div className="px-3 py-2 border-t border-line bg-canvas/50 flex gap-1.5 overflow-x-auto">
            {suggestions.map((s) => (
              <button
                key={s}
                onClick={() => handleSend(s)}
                className="shrink-0 text-[11px] px-2.5 py-1 rounded border border-line bg-surface hover:border-accent hover:text-accent text-ink/80 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-2.5 border-t border-line bg-surface flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about NiV, glossary, charts, uploads…"
              className="flex-1 text-xs px-3 py-2 rounded border border-line bg-canvas focus:bg-surface focus:border-accent focus:outline-none text-ink placeholder:text-muted"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="p-2 rounded bg-accent text-white hover:bg-accent-hover disabled:opacity-40 transition-colors"
              aria-label="Send message"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
