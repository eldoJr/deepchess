'use client';

import { useRef, useState, useEffect } from 'react';
import { SendHorizonal, Bot, Sparkles } from 'lucide-react';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

const SUGGESTIONS = [
  'What is the best plan here?',
  'Explain the last move',
  'What are the key weaknesses?',
];

export function ChatPanel() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: "I'm your AI chess coach. Ask me anything about the current position — plans, tactics, weaknesses, or move explanations.",
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function send(text?: string) {
    const question = (text ?? input).trim();
    if (!question) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: question }]);
    setLoading(true);

    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'In this position, White has a slight advantage due to better piece coordination and control of the center. The key plan is to advance the d-pawn and activate the rooks on the open files.',
        },
      ]);
      setLoading(false);
    }, 1200);
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Header */}
      <div className="px-4 h-10 flex items-center gap-2 border-b border-surface-border shrink-0">
        <Bot size={12} strokeWidth={1.75} className="text-zinc-500" />
        <span className="text-[10px] font-semibold tracking-widest uppercase text-zinc-500">AI Coach</span>
        <span className="ml-auto w-1.5 h-1.5 bg-[#e8400c] animate-pulse" />
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-3 min-h-0">
        {messages.map((m, i) => (
          <div key={i} className={`flex flex-col gap-1 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <span className="text-[9px] uppercase tracking-widest text-zinc-600 flex items-center gap-1">
              {m.role === 'assistant' && <Sparkles size={8} className="text-[#e8400c]" />}
              {m.role === 'user' ? 'You' : 'DeepChess AI'}
            </span>
            <div className={`text-xs leading-relaxed px-3 py-2 max-w-[90%] ${
              m.role === 'user'
                ? 'bg-[#e8400c] text-white'
                : 'bg-[#161616] border border-[#222] text-zinc-300'
            }`}>
              {m.content}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex flex-col gap-1 items-start">
            <span className="text-[9px] uppercase tracking-widest text-zinc-600 flex items-center gap-1">
              <Sparkles size={8} className="text-[#e8400c]" />
              DeepChess AI
            </span>
            <div className="bg-[#161616] border border-[#222] px-3 py-2 flex items-center gap-1">
              {[0, 1, 2].map((i) => (
                <span key={i} className="w-1 h-1 bg-zinc-500 animate-bounce" style={{ animationDelay: `${i * 150}ms` }} />
              ))}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Suggestions */}
      {messages.length <= 1 && (
        <div className="px-4 pb-2 flex flex-col gap-1 shrink-0">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              className="text-left text-[10px] text-zinc-500 hover:text-zinc-300 border border-[#1f1f1f] hover:border-zinc-600 px-3 py-1.5 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="border-t border-surface-border flex items-center shrink-0">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send()}
          placeholder="Ask about this position…"
          className="flex-1 bg-transparent px-4 py-3 text-xs text-zinc-300 placeholder-zinc-600 outline-none"
        />
        <button
          onClick={() => send()}
          disabled={loading || !input.trim()}
          className="px-4 h-full flex items-center justify-center text-[#e8400c] hover:text-[#ff4d1a] disabled:text-zinc-700 transition-colors border-l border-surface-border"
        >
          <SendHorizonal size={14} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
