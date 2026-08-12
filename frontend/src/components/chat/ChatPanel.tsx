'use client';

import { useRef, useState, useEffect, useCallback } from 'react';
import { Send, BrainCircuit, Square } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Message { role: 'user' | 'assistant'; content: string; streaming?: boolean; }

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

function getToken(): string | null {
  try { return JSON.parse(localStorage.getItem('deepchess-auth') ?? '{}')?.state?.token ?? null; }
  catch { return null; }
}

const SUGGESTIONS = [
  'What is the best plan here?',
  'Explain the key weaknesses.',
  'What are the tactical ideas?',
];

interface ChatPanelProps {
  fen: string;
}

export function ChatPanel({ fen }: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([{
    role: 'assistant',
    content: "I'm your AI coach. Ask me anything about the current position.",
  }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef  = useRef<AbortController | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = useCallback(async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    setInput('');

    const userMsg: Message = { role: 'user', content };
    const asstMsg: Message = { role: 'assistant', content: '', streaming: true };
    setMessages((p) => [...p, userMsg, asstMsg]);
    setLoading(true);

    abortRef.current = new AbortController();
    const token = getToken();

    try {
      const res = await fetch(`${BASE}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          fen,
          messages: [...messages, userMsg].map((m) => ({ role: m.role, content: m.content })),
        }),
        signal: abortRef.current.signal,
      });

      if (!res.ok || !res.body) throw new Error();

      const reader  = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const raw = line.slice(6).trim();
          if (raw === '[DONE]') break;
          try {
            const { content: chunk } = JSON.parse(raw);
            if (chunk) setMessages((p) => {
              const next = [...p];
              const last = next[next.length - 1];
              if (last?.role === 'assistant') next[next.length - 1] = { ...last, content: last.content + chunk };
              return next;
            });
          } catch { /* skip */ }
        }
      }
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      setMessages((p) => {
        const next = [...p];
        const last = next[next.length - 1];
        if (last?.role === 'assistant') next[next.length - 1] = { ...last, content: last.content || 'Connection error.', streaming: false };
        return next;
      });
    } finally {
      setMessages((p) => {
        const next = [...p];
        const last = next[next.length - 1];
        if (last?.role === 'assistant') next[next.length - 1] = { ...last, streaming: false };
        return next;
      });
      setLoading(false);
    }
  }, [input, loading, messages, fen]);

  function stop() {
    abortRef.current?.abort();
    setLoading(false);
    setMessages((p) => {
      const next = [...p];
      const last = next[next.length - 1];
      if (last?.streaming) next[next.length - 1] = { ...last, streaming: false };
      return next;
    });
  }

  const showSuggestions = messages.length <= 1 && !loading;

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Header */}
      <div className="px-4 h-10 flex items-center gap-2 border-b border-[#1f1f1f] shrink-0">
        <BrainCircuit size={12} strokeWidth={1.75} className="text-[#e8400c]" />
        <span className="text-[10px] font-semibold tracking-widest uppercase text-zinc-500">AI Coach</span>
        <span className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-3 min-h-0">
        {messages.map((m, i) => (
          <div key={i} className={`flex flex-col gap-1 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            {m.role === 'user' ? (
              <div className="bg-[#e8400c] text-white text-xs px-3 py-2 rounded-2xl rounded-br-sm max-w-[90%] leading-relaxed">
                {m.content}
              </div>
            ) : (
              <div className="bg-[#111] border border-[#1f1f1f] text-zinc-300 text-xs px-3 py-2 rounded-2xl rounded-tl-sm max-w-[95%] leading-relaxed">
                {m.streaming && m.content === '' ? (
                  <div className="flex items-center gap-1 py-0.5">
                    {[0, 150, 300].map((d) => (
                      <span key={d} className="w-1.5 h-1.5 rounded-full bg-zinc-600 animate-pulse" style={{ animationDelay: `${d}ms` }} />
                    ))}
                  </div>
                ) : (
                  <>
                    <ReactMarkdown remarkPlugins={[remarkGfm]}
                      components={{
                        p: ({ children }) => <p className="mb-1.5 last:mb-0">{children}</p>,
                        strong: ({ children }) => <strong className="font-semibold text-zinc-100">{children}</strong>,
                        ul: ({ children }) => <ul className="mb-1.5 space-y-0.5 pl-3">{children}</ul>,
                        li: ({ children }) => <li className="list-disc text-zinc-400">{children}</li>,
                        code: ({ children }) => <code className="bg-[#1a1a1a] px-1 rounded text-[10px] font-mono text-[#e8400c]">{children}</code>,
                      }}
                    >
                      {m.content}
                    </ReactMarkdown>
                    {m.streaming && <span className="inline-block w-0.5 h-3 bg-[#e8400c] ml-0.5 animate-pulse align-middle rounded-full" />}
                  </>
                )}
              </div>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Suggestions */}
      {showSuggestions && (
        <div className="px-3 pb-2 flex flex-col gap-1 shrink-0">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => send(s)}
              className="text-left text-[10px] text-zinc-500 hover:text-zinc-300 border border-[#1f1f1f] hover:border-zinc-600 px-3 py-1.5 rounded-lg transition-colors">
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="border-t border-[#1f1f1f] flex items-center shrink-0 gap-1 px-2 py-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send()}
          placeholder="Ask about this position…"
          className="flex-1 bg-[#111] border border-[#1f1f1f] focus:border-[#e8400c]/40 rounded-lg px-3 py-2 text-xs text-zinc-300 placeholder-zinc-700 outline-none transition-colors"
        />
        {loading ? (
          <button onClick={stop}
            className="w-8 h-8 flex items-center justify-center bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg text-zinc-500 hover:text-zinc-300 transition-colors shrink-0">
            <Square size={10} strokeWidth={2} className="fill-current" />
          </button>
        ) : (
          <button onClick={() => send()} disabled={!input.trim()}
            className="w-8 h-8 flex items-center justify-center bg-[#e8400c] hover:bg-[#ff4d1a] disabled:opacity-25 rounded-lg transition-colors shrink-0">
            <Send size={12} strokeWidth={2} className="text-white" />
          </button>
        )}
      </div>
    </div>
  );
}
