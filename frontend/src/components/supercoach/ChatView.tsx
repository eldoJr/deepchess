'use client';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowUp, Check, Copy, RefreshCw, Square, Trash2 } from 'lucide-react';
import { Button, Kbd, Textarea } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { EASE_EXPO } from '@/lib/motion';
import { Markdown } from './Markdown';
import { localInsight, useLocalSnapshot } from './useSupercoach';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

const SUGGESTIONS = [
  "What's my biggest weakness right now?",
  'Why do I keep losing won positions?',
  'What openings should I focus on?',
  'How can I improve my puzzle accuracy?',
  'Analyze my performance this week.',
  'What should I work on today?',
] as const;

type Status = 'streaming' | 'done' | 'stopped' | 'error';

interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  status: Status;
}

function getToken(): string | null {
  try {
    const raw = localStorage.getItem('deepchess-auth');
    return raw ? (JSON.parse(raw)?.state?.token ?? null) : null;
  } catch {
    return null;
  }
}

function isAbort(e: unknown): boolean {
  return e instanceof DOMException && e.name === 'AbortError';
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      })
      .catch(() => undefined);
  };
  return (
    <Button size="sm" variant="ghost" icon={copied ? <Check size={13} strokeWidth={1.75} /> : <Copy size={13} strokeWidth={1.5} />} onClick={copy}>
      {copied ? 'Copied' : 'Copy'}
    </Button>
  );
}

function Caret() {
  return <span aria-hidden="true" className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] animate-pulse bg-primary" />;
}

interface MessageViewProps {
  message: ChatMessage;
  isLast: boolean;
  canRegenerate: boolean;
  onRegenerate: () => void;
  onRetry: () => void;
  offlineNote: string | null;
}

function MessageView({ message, isLast, canRegenerate, onRegenerate, onRetry, offlineNote }: MessageViewProps) {
  if (message.role === 'user') {
    return (
      <motion.div
        className="border-t border-ink-line py-8"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE_EXPO }}
      >
        <span className="eyebrow">You</span>
        <p className="mt-3 whitespace-pre-wrap text-[17px] leading-relaxed text-bone">{message.content}</p>
      </motion.div>
    );
  }
  const streaming = message.status === 'streaming';
  const failed = message.status === 'error';
  return (
    <motion.div
      className="border-t border-ink-line py-8"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE_EXPO }}
    >
      <span className="eyebrow text-primary">Coach</span>
      <div className="mt-3" aria-live={streaming ? 'polite' : 'off'} aria-busy={streaming}>
        {message.content ? (
          <>
            <Markdown>{message.content}</Markdown>
            {streaming && <Caret />}
          </>
        ) : streaming ? (
          <div className="flex items-center gap-[3px] py-2" role="status" aria-label="The coach is thinking">
            {[0, 1, 2].map((i) => (
              <span key={i} className="thinking-dot inline-block h-[4px] w-[4px] bg-primary" style={{ animationDelay: `${i * 0.16}s` }} />
            ))}
          </div>
        ) : null}
        {failed && (
          <div role="alert" className="mt-4 border-y border-ink-line py-5">
            <p className="display-serif text-[22px] leading-tight text-bone-dim">The coach could not be reached.</p>
            <p className="mt-2 max-w-[56ch] text-[13.5px] leading-relaxed text-bone-faint">
              {offlineNote ?? 'Check that the server is running, then try again.'}
            </p>
            <Button className="mt-4" size="sm" icon={<RefreshCw size={14} strokeWidth={1.5} />} onClick={onRetry}>
              Try again
            </Button>
          </div>
        )}
        {message.status === 'stopped' && <p className="eyebrow mt-3">Stopped</p>}
      </div>
      {!streaming && !failed && message.content && (
        <div className="mt-4 flex gap-1 -ml-3">
          <CopyButton text={message.content} />
          {isLast && canRegenerate && (
            <Button size="sm" variant="ghost" icon={<RefreshCw size={13} strokeWidth={1.5} />} onClick={onRegenerate}>
              Regenerate
            </Button>
          )}
        </div>
      )}
    </motion.div>
  );
}

export function ChatView() {
  const user = useAuthStore((s) => s.user);
  const local = useLocalSnapshot();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const messagesRef = useRef<ChatMessage[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const nextId = useRef(1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const commit = useCallback((next: ChatMessage[]) => {
    messagesRef.current = next;
    setMessages(next);
  }, []);

  const patchLast = useCallback(
    (patch: (m: ChatMessage) => ChatMessage) => {
      const list = messagesRef.current;
      if (list.length === 0) return;
      commit([...list.slice(0, -1), patch(list[list.length - 1])]);
    },
    [commit],
  );

  /** Streams an answer to the conversation in `history`, which must end with a user message. */
  const run = useCallback(
    async (history: ChatMessage[]) => {
      const assistant: ChatMessage = { id: nextId.current++, role: 'assistant', content: '', status: 'streaming' };
      commit([...history, assistant]);
      setBusy(true);
      stickRef.current = true;
      const controller = new AbortController();
      abortRef.current = controller;
      const token = getToken();
      try {
        const res = await fetch(`${BASE}/chat/supercoach`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify({ messages: history.map((m) => ({ role: m.role, content: m.content })) }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error(`Server error ${res.status}`);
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
            if (!line.startsWith('data: ')) continue;
            const data = line.slice(6).trim();
            if (data === '[DONE]') {
              finished = true;
              break;
            }
            try {
              const chunk = (JSON.parse(data) as { content?: string }).content;
              if (chunk) patchLast((m) => ({ ...m, content: m.content + chunk }));
            } catch {
              /* ignore a malformed frame */
            }
          }
        }
        patchLast((m) => ({ ...m, status: m.content ? 'done' : 'error' }));
      } catch (e) {
        if (isAbort(e)) patchLast((m) => ({ ...m, status: 'stopped' }));
        else patchLast((m) => ({ ...m, status: 'error' }));
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setBusy(false);
      }
    },
    [commit, patchLast],
  );

  const send = useCallback(
    (text: string) => {
      const content = text.trim();
      if (!content || abortRef.current) return;
      setInput('');
      void run([...messagesRef.current, { id: nextId.current++, role: 'user', content, status: 'done' }]);
    },
    [run],
  );

  const regenerate = useCallback(() => {
    if (abortRef.current) return;
    const list = messagesRef.current;
    const last = list[list.length - 1];
    const history = last?.role === 'assistant' ? list.slice(0, -1) : list;
    if (history.length === 0 || history[history.length - 1].role !== 'user') return;
    void run(history);
  }, [run]);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const clear = useCallback(() => {
    abortRef.current?.abort();
    commit([]);
    setInput('');
    inputRef.current?.focus();
  }, [commit]);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Keep the newest text in view unless the reader scrolled up.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTo({ top: el.scrollHeight });
  }, [messages]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!busy) send(input);
    }
  };

  const empty = messages.length === 0;
  const offlineNote = local && local.games > 0 ? `In the meantime: ${localInsight(local)}` : null;

  return (
    <div className="flex h-screen flex-1 flex-col overflow-hidden">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-ink-line px-12">
        <div className="flex items-center gap-6">
          <Link
            href="/supercoach"
            aria-label="Back to Supercoach"
            className="text-bone-faint transition-colors duration-400 ease-expo hover:text-bone"
          >
            <ArrowLeft size={16} strokeWidth={1.5} />
          </Link>
          <span className="eyebrow">Supercoach — Chat</span>
        </div>
        <Button size="sm" variant="ghost" icon={<Trash2 size={13} strokeWidth={1.5} />} disabled={empty && !busy} onClick={clear}>
          New conversation
        </Button>
      </header>

      <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto px-12">
        <div className="mx-auto w-full max-w-[760px] pb-10 pt-12">
          <AnimatePresence initial={false} mode="wait">
            {empty ? (
              <motion.div
                key="empty"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.8, ease: EASE_EXPO }}
              >
                <h1 className="display text-[clamp(40px,5vw,68px)] text-bone">
                  {user?.username ? `${user.username}, ask` : 'Ask'} <span className="display-serif text-primary">anything.</span>
                </h1>
                <p className="mt-5 max-w-[48ch] text-[15px] leading-relaxed text-bone-dim">
                  The coach has your results and trends open. Ask about a weakness, an opening, or what to practise today.
                </p>
                <div className="mt-10 flex flex-wrap gap-2" role="list" aria-label="Suggested questions">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="listitem"
                      onClick={() => send(s)}
                      className="border border-ink-line px-4 py-2.5 text-left text-[13.5px] text-bone-dim transition-[color,border-color,background-color] duration-400 ease-expo hover:border-ink-line-strong hover:bg-surface-hover hover:text-bone"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div key="thread" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
                {messages.map((m, i) => (
                  <MessageView
                    key={m.id}
                    message={m}
                    isLast={i === messages.length - 1}
                    canRegenerate={!busy}
                    onRegenerate={regenerate}
                    onRetry={regenerate}
                    offlineNote={offlineNote}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="shrink-0 border-t border-ink-line px-12 py-5">
        <div className="mx-auto flex w-full max-w-[760px] items-end gap-3">
          <Textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            aria-label="Message the coach"
            placeholder="Ask about your games, openings, or what to train next"
            className="!font-sans !text-[15px] max-h-[200px] min-h-[48px] resize-none"
          />
          {busy ? (
            <Button size="lg" icon={<Square size={14} strokeWidth={1.75} />} onClick={stop} aria-label="Stop generating">
              Stop
            </Button>
          ) : (
            <Button
              size="lg"
              variant="primary"
              icon={<ArrowUp size={16} strokeWidth={1.75} />}
              disabled={input.trim() === ''}
              onClick={() => send(input)}
              aria-label="Send message"
            >
              Send
            </Button>
          )}
        </div>
        <p className="mx-auto mt-3 flex max-w-[760px] items-center gap-2 text-[12px] text-bone-faint">
          <Kbd>Enter</Kbd> to send <Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> for a new line
        </p>
      </div>
    </div>
  );
}
