'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUp, Square } from 'lucide-react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

type Role = 'user' | 'assistant';

interface Message {
  id: number;
  role: Role;
  content: string;
  streaming?: boolean;
  failed?: boolean;
}

interface ChatPanelProps {
  fen: string;
  className?: string;
}

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

const SUGGESTIONS = ['What is the best plan here?', 'Which pieces are badly placed?', 'Show me the tactical ideas.'] as const;

const MARKDOWN: Components = {
  p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-medium text-bone">{children}</strong>,
  em: ({ children }) => <em className="display-serif text-[15px] text-bone">{children}</em>,
  ul: ({ children }) => <ul className="mb-3 list-disc space-y-1 pl-4 marker:text-bone-faint last:mb-0">{children}</ul>,
  ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1 pl-4 marker:text-bone-faint last:mb-0">{children}</ol>,
  code: ({ children }) => <code className="tnum bg-surface px-1 font-mono text-[12px] text-primary">{children}</code>,
  h1: ({ children }) => <h3 className="display mb-2 text-[17px] text-bone">{children}</h3>,
  h2: ({ children }) => <h3 className="display mb-2 text-[17px] text-bone">{children}</h3>,
  h3: ({ children }) => <h3 className="display mb-2 text-[15px] text-bone">{children}</h3>,
  table: ({ children }) => (
    <div className="mb-3 overflow-x-auto">
      <table className="w-full border-collapse text-left text-[12px]">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="eyebrow border-b border-ink-line py-1.5 pr-3">{children}</th>,
  td: ({ children }) => <td className="border-b border-ink-line/60 py-1.5 pr-3">{children}</td>,
};

function readToken(): string | null {
  try {
    const raw = localStorage.getItem('deepchess-auth');
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && 'state' in parsed) {
      const state = (parsed as { state?: { token?: unknown } }).state;
      return typeof state?.token === 'string' ? state.token : null;
    }
    return null;
  } catch {
    return null;
  }
}

/** Extracts the text chunks from one SSE line, or null at the end marker. */
function parseSseLine(line: string): { chunk: string } | 'done' | null {
  if (!line.startsWith('data:')) return null;
  const raw = line.slice(5).trim();
  if (raw === '[DONE]') return 'done';
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && 'content' in parsed) {
      const content = (parsed as { content: unknown }).content;
      if (typeof content === 'string') return { chunk: content };
    }
  } catch {
    /* ignore partial frames */
  }
  return null;
}

/** Streaming coach chat for the current position. */
export function ChatPanel({ fen, className = '' }: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const idRef = useRef(1);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const patchLast = useCallback((patch: (m: Message) => Message) => {
    setMessages((prev) => {
      if (prev.length === 0) return prev;
      const next = prev.slice();
      next[next.length - 1] = patch(next[next.length - 1]);
      return next;
    });
  }, []);

  const send = useCallback(
    async (text: string, history: Message[]) => {
      const content = text.trim();
      if (!content || busy) return;
      const user: Message = { id: idRef.current++, role: 'user', content };
      const reply: Message = { id: idRef.current++, role: 'assistant', content: '', streaming: true };
      setMessages([...history, user, reply]);
      setInput('');
      setBusy(true);
      const controller = new AbortController();
      abortRef.current = controller;
      const token = readToken();
      try {
        const res = await fetch(`${BASE}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify({ fen, messages: [...history, user].map(({ role, content: c }) => ({ role, content: c })) }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error('bad response');
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let finished = false;
        while (!finished) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            const parsed = parseSseLine(line);
            if (parsed === 'done') {
              finished = true;
              break;
            }
            if (parsed) patchLast((m) => ({ ...m, content: m.content + parsed.chunk }));
          }
        }
        patchLast((m) => ({ ...m, streaming: false, failed: m.content === '' }));
      } catch (err) {
        const aborted = err instanceof DOMException && err.name === 'AbortError';
        patchLast((m) => ({ ...m, streaming: false, failed: !aborted && m.content === '' }));
      } finally {
        setBusy(false);
      }
    },
    [busy, fen, patchLast],
  );

  const stop = () => abortRef.current?.abort();

  const retry = () => {
    const last = [...messages].reverse().find((m) => m.role === 'user');
    if (!last) return;
    const history = messages.slice(0, messages.findIndex((m) => m.id === last.id));
    void send(last.content, history);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send(input, messages.filter((m) => !m.failed));
  };

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto" role="log" aria-live="polite" aria-label="Coach conversation">
        {messages.length === 0 ? (
          <div className="py-6">
            <p className="display-serif text-[24px] leading-tight text-bone-dim">Ask about this position.</p>
            <p className="mt-3 text-[13px] leading-relaxed text-bone-faint">
              The coach sees the board as it is right now and answers in plain language.
            </p>
            <ul className="mt-6 flex flex-col">
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => void send(s, [])}
                    className="group flex w-full items-center justify-between gap-3 border-t border-ink-line py-3 text-left text-[13px] text-bone-dim transition-colors duration-400 ease-expo hover:text-bone"
                  >
                    <span className="transition-transform duration-600 ease-expo group-hover:translate-x-1">{s}</span>
                    <ArrowUp size={14} strokeWidth={1.5} className="rotate-45 text-bone-faint" />
                  </button>
                </li>
              ))}
              <li className="border-t border-ink-line" aria-hidden="true" />
            </ul>
          </div>
        ) : (
          <ol>
            {messages.map((m) => (
              <li key={m.id} className="border-b border-ink-line py-4 first:pt-0">
                <span className="eyebrow">{m.role === 'user' ? 'You' : 'Coach'}</span>
                <div className={`mt-2 text-[14px] leading-relaxed ${m.role === 'user' ? 'text-bone' : 'text-bone-dim'}`}>
                  {m.role === 'user' ? (
                    m.content
                  ) : m.failed ? (
                    <div className="flex flex-col items-start gap-2">
                      <span className="display-serif text-[18px] text-bone-dim">The coach is out of reach.</span>
                      <span className="text-[13px] text-bone-faint">Check that the backend is running, then try again.</span>
                      <button type="button" onClick={retry} className="eyebrow text-primary hover:text-primary-hover">
                        Retry
                      </button>
                    </div>
                  ) : m.streaming && m.content === '' ? (
                    <span className="flex h-5 items-center gap-1.5" role="status" aria-label="Coach is thinking">
                      {[0, 1, 2].map((d) => (
                        <span key={d} className="h-1 w-1 animate-pulse rounded-full bg-bone-faint" style={{ animationDelay: `${d * 160}ms` }} />
                      ))}
                    </span>
                  ) : (
                    <>
                      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN}>
                        {m.content}
                      </ReactMarkdown>
                      {m.streaming && <span aria-hidden="true" className="ml-0.5 inline-block h-3.5 w-px animate-pulse bg-primary align-middle" />}
                    </>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
      <form onSubmit={onSubmit} className="mt-3 flex shrink-0 items-center gap-2 border-t border-ink-line pt-3">
        <label htmlFor="coach-input" className="sr-only">
          Ask the coach
        </label>
        <input
          id="coach-input"
          name="message"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about this position…"
          autoComplete="off"
          enterKeyHint="send"
          className="h-10 min-w-0 flex-1 border border-ink-line bg-transparent px-3 text-[14px] text-bone transition-[border-color] duration-400 ease-expo placeholder:text-bone-faint/70 hover:border-ink-line-strong focus:border-primary focus:outline-none"
        />
        {busy ? (
          <button
            type="button"
            onClick={stop}
            aria-label="Stop response"
            className="flex h-10 w-10 shrink-0 items-center justify-center border border-ink-line-strong text-bone-dim transition-colors duration-400 ease-expo hover:border-bone-faint hover:text-bone"
          >
            <Square size={12} strokeWidth={2} className="fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="Send message"
            className="flex h-10 w-10 shrink-0 items-center justify-center bg-primary text-primary-ink transition-[background-color,opacity] duration-400 ease-expo hover:bg-primary-hover disabled:opacity-35"
          >
            <ArrowUp size={16} strokeWidth={1.75} />
          </button>
        )}
      </form>
    </div>
  );
}
