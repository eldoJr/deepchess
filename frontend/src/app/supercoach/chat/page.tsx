'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, BrainCircuit, RotateCcw, Copy, Check, Square } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Components } from 'react-markdown';

interface Message { role: 'user' | 'assistant'; content: string; streaming?: boolean; }

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

const SUGGESTIONS = [
  "What's my biggest weakness right now?",
  'Why do I keep losing won positions?',
  'What openings should I focus on?',
  'How can I improve my puzzle accuracy?',
  'Analyze my performance this week.',
  'What should I work on today?',
];

function getToken(): string | null {
  try {
    const raw = localStorage.getItem('deepchess-auth');
    return raw ? JSON.parse(raw)?.state?.token ?? null : null;
  } catch { return null; }
}

// ── Markdown components ───────────────────────────────────────────────────────

const mdComponents: Components = {
  p: ({ children }) => <p className="mb-3 last:mb-0 leading-relaxed">{children}</p>,
  h1: ({ children }) => <h1 className="text-base font-bold text-zinc-100 mt-5 mb-2 first:mt-0">{children}</h1>,
  h2: ({ children }) => <h2 className="text-sm font-bold text-zinc-100 mt-4 mb-2 first:mt-0">{children}</h2>,
  h3: ({ children }) => (
    <h3 className="text-xs font-bold text-zinc-200 uppercase tracking-wider mt-4 mb-2 first:mt-0 flex items-center gap-1.5">
      <span className="w-0.5 h-3 bg-[#e8400c] rounded-full shrink-0" />
      {children}
    </h3>
  ),
  ul: ({ children }) => <ul className="mb-3 last:mb-0 space-y-1.5 pl-0">{children}</ul>,
  ol: ({ children }) => <ol className="mb-3 last:mb-0 space-y-1.5 pl-0 list-none counter-reset-[item]">{children}</ol>,
  li: ({ children, ...props }) => {
    const ordered = (props as any).ordered;
    return (
      <li className="flex gap-2.5 text-sm leading-relaxed">
        {ordered
          ? <span className="shrink-0 w-5 h-5 rounded-md bg-[#e8400c]/15 border border-[#e8400c]/20 text-[#e8400c] text-[10px] font-bold flex items-center justify-center mt-0.5" />
          : <span className="shrink-0 w-1.5 h-1.5 rounded-full bg-[#e8400c]/60 mt-2" />
        }
        <span>{children}</span>
      </li>
    );
  },
  strong: ({ children }) => <strong className="font-semibold text-zinc-100">{children}</strong>,
  em: ({ children }) => <em className="italic text-zinc-400">{children}</em>,
  code: ({ children, className }) => {
    const isBlock = className?.includes('language-');
    if (isBlock) {
      return (
        <code className="block bg-[#0d0d0d] border border-[#2a2a2a] rounded-lg px-4 py-3 text-xs font-mono text-zinc-300 overflow-x-auto my-3">
          {children}
        </code>
      );
    }
    return (
      <code className="bg-[#1a1a1a] border border-[#2a2a2a] rounded px-1.5 py-0.5 text-[11px] font-mono text-[#e8400c]">
        {children}
      </code>
    );
  },
  pre: ({ children }) => <pre className="my-3 overflow-x-auto">{children}</pre>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-[#e8400c]/40 pl-3 my-3 text-zinc-500 italic text-sm">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-[#1f1f1f] my-4" />,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#e8400c] hover:underline">
      {children}
    </a>
  ),
};

// ── CopyButton ────────────────────────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }
  return (
    <button
      onClick={copy}
      className="opacity-0 group-hover:opacity-100 transition-opacity w-6 h-6 flex items-center justify-center rounded-md hover:bg-[#1f1f1f] text-zinc-600 hover:text-zinc-400"
      title="Copy"
    >
      {copied ? <Check size={11} strokeWidth={2} className="text-emerald-500" /> : <Copy size={11} strokeWidth={1.75} />}
    </button>
  );
}

// ── MessageBubble ─────────────────────────────────────────────────────────────

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === 'user';

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[72%] bg-[#e8400c] text-white px-4 py-2.5 rounded-2xl rounded-br-sm text-sm leading-relaxed">
          {msg.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3 group">
      <div className="w-7 h-7 rounded-full bg-[#e8400c]/10 border border-[#e8400c]/20 flex items-center justify-center shrink-0 mt-1">
        <BrainCircuit size={13} strokeWidth={1.75} className="text-[#e8400c]" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl rounded-tl-sm px-5 py-4 text-sm text-zinc-300">
          {msg.streaming && msg.content === '' ? (
            <div className="flex items-center gap-1.5 py-1">
              {[0, 150, 300].map((d) => (
                <span key={d} className="w-1.5 h-1.5 rounded-full bg-zinc-600 animate-pulse" style={{ animationDelay: `${d}ms` }} />
              ))}
            </div>
          ) : (
            <>
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
                {msg.content}
              </ReactMarkdown>
              {msg.streaming && (
                <span className="inline-block w-0.5 h-4 bg-[#e8400c] ml-0.5 animate-pulse align-middle rounded-full" />
              )}
            </>
          )}
        </div>
        {!msg.streaming && msg.content && (
          <div className="flex items-center gap-1 mt-1.5 pl-1">
            <CopyButton text={msg.content} />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function SupercoachChatPage() {
  const { user } = useAuthStore();
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Hi${user?.username ? ` **${user.username}**` : ''}! I'm your Supercoach — I have access to your real game data, stats, and performance trends.\n\nAsk me anything and I'll give you specific, data-driven coaching.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const send = useCallback(async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    setInput('');

    const userMsg: Message = { role: 'user', content };
    const assistantMsg: Message = { role: 'assistant', content: '', streaming: true };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setLoading(true);

    const token = getToken();
    abortRef.current = new AbortController();

    try {
      const res = await fetch(`${BASE}/chat/supercoach`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          messages: [...messages, userMsg].map((m) => ({ role: m.role, content: m.content })),
        }),
        signal: abortRef.current.signal,
      });

      if (!res.ok || !res.body) throw new Error(`Server error ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();
          if (data === '[DONE]') break;
          try {
            const { content: chunk } = JSON.parse(data);
            if (chunk) {
              setMessages((prev) => {
                const next = [...prev];
                const last = next[next.length - 1];
                if (last?.role === 'assistant') next[next.length - 1] = { ...last, content: last.content + chunk };
                return next;
              });
            }
          } catch { /* skip */ }
        }
      }
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      setMessages((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last?.role === 'assistant') next[next.length - 1] = { ...last, content: last.content || 'Sorry, I had trouble connecting. Please try again.', streaming: false };
        return next;
      });
    } finally {
      setMessages((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last?.role === 'assistant') next[next.length - 1] = { ...last, streaming: false };
        return next;
      });
      setLoading(false);
    }
  }, [input, loading, messages]);

  function stop() {
    abortRef.current?.abort();
    setLoading(false);
    setMessages((prev) => {
      const next = [...prev];
      const last = next[next.length - 1];
      if (last?.streaming) next[next.length - 1] = { ...last, streaming: false };
      return next;
    });
  }

  function reset() {
    stop();
    setMessages([{
      role: 'assistant',
      content: `Hi${user?.username ? ` **${user.username}**` : ''}! I'm your Supercoach. Ask me anything about your chess performance.`,
    }]);
  }

  const showSuggestions = messages.length <= 1 && !loading;

  return (
    <div className="flex flex-col bg-[#0a0a0a]" style={{ height: '100vh' }}>

      {/* Header */}
      <div className="px-6 py-4 border-b border-[#1a1a1a] shrink-0 flex items-center justify-between bg-[#0a0a0a]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#e8400c]/10 border border-[#e8400c]/20 flex items-center justify-center">
            <BrainCircuit size={16} strokeWidth={1.5} className="text-[#e8400c]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-zinc-100">Supercoach</span>
              <span className="text-[9px] font-bold uppercase tracking-widest text-[#e8400c] bg-[#e8400c]/10 px-2 py-0.5 rounded-full">BETA</span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] text-zinc-600">Data-aware · Streaming</span>
            </div>
          </div>
        </div>
        <button
          onClick={reset}
          title="New conversation"
          className="flex items-center gap-1.5 px-3 h-8 text-zinc-600 hover:text-zinc-300 hover:bg-[#161616] border border-transparent hover:border-[#2a2a2a] rounded-lg transition-all text-[11px] font-medium"
        >
          <RotateCcw size={11} strokeWidth={2} />
          New chat
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto">
        <div className="flex flex-col gap-6 max-w-[800px] mx-auto px-6 py-8">
          {messages.map((m, i) => <MessageBubble key={i} msg={m} />)}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Suggestions */}
      {showSuggestions && (
        <div className="max-w-[800px] mx-auto w-full px-6 pb-4">
          <p className="text-[10px] text-zinc-700 uppercase tracking-widest font-semibold mb-2.5">Try asking</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="text-left text-[11px] px-3 py-2.5 bg-[#0f0f0f] border border-[#1f1f1f] hover:border-[#e8400c]/30 hover:bg-[#141414] text-zinc-500 hover:text-zinc-200 rounded-xl transition-all leading-snug"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="px-6 pb-6 shrink-0 max-w-[800px] mx-auto w-full">
        <div className="bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl focus-within:border-[#e8400c]/30 transition-colors overflow-hidden">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
            }}
            placeholder="Ask your coach anything…"
            rows={1}
            className="w-full bg-transparent text-sm text-zinc-200 placeholder-zinc-700 outline-none resize-none leading-relaxed px-4 pt-3.5 pb-2"
            style={{ minHeight: '52px', maxHeight: '160px' }}
          />
          <div className="flex items-center justify-between px-3 pb-3">
            <span className="text-[10px] text-zinc-700">Enter to send · Shift+Enter for new line</span>
            <div className="flex items-center gap-2">
              {loading && (
                <button
                  onClick={stop}
                  className="flex items-center gap-1.5 px-3 h-7 text-[11px] font-medium text-zinc-400 hover:text-zinc-200 bg-[#1a1a1a] hover:bg-[#222] border border-[#2a2a2a] rounded-lg transition-all"
                >
                  <Square size={9} strokeWidth={2} className="fill-current" />
                  Stop
                </button>
              )}
              <button
                onClick={() => send()}
                disabled={!input.trim() || loading}
                className="w-8 h-8 rounded-xl bg-[#e8400c] hover:bg-[#ff4d1a] disabled:opacity-25 disabled:cursor-not-allowed flex items-center justify-center transition-all"
              >
                <Send size={13} strokeWidth={2} className="text-white" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
