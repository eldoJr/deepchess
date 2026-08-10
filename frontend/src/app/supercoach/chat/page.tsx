'use client';

import { useState, useRef, useEffect } from 'react';
import { apiClient } from '@/lib/api/client';
import { MessageSquare, Send, Loader2 } from 'lucide-react';

interface Message { role: 'user' | 'assistant'; content: string; }

const SUGGESTIONS = [
  'What was my biggest weakness this week?',
  'How can I improve my endgame conversion?',
  'What openings should I focus on?',
  'Why do I keep losing won positions?',
];

export default function SupercoachChatPage() {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: "Hi! I'm your Supercoach. Ask me anything about your chess — your games, patterns, weaknesses, or what to work on next." },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    setInput('');
    const next: Message[] = [...messages, { role: 'user', content }];
    setMessages(next);
    setLoading(true);
    try {
      const res = await apiClient.post<{ reply: string }>('/chat', {
        messages: next.map((m) => ({ role: m.role, content: m.content })),
        fen: null,
      });
      setMessages([...next, { role: 'assistant', content: res.reply }]);
    } catch {
      setMessages([...next, { role: 'assistant', content: 'Sorry, I had trouble connecting. Try again.' }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-screen bg-[#0a0a0a]">
      {/* Header */}
      <div className="px-8 py-5 border-b border-[#1f1f1f] shrink-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Supercoach</span>
          <span className="text-[9px] font-bold uppercase tracking-widest text-[#e8400c] bg-[#e8400c]/10 px-2 py-0.5 rounded-full ml-1">BETA</span>
        </div>
        <div className="flex items-center gap-3">
          <MessageSquare size={18} strokeWidth={1.5} className="text-[#e8400c]" />
          <h1 className="text-lg font-bold text-zinc-100">Chat with Coach</h1>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-8 py-6 flex flex-col gap-4 max-w-[800px] w-full mx-auto">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${
              m.role === 'user'
                ? 'bg-[#e8400c] text-white rounded-br-sm'
                : 'bg-[#111] border border-[#1f1f1f] text-zinc-300 rounded-bl-sm'
            }`}>
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="px-4 py-3 bg-[#111] border border-[#1f1f1f] rounded-2xl rounded-bl-sm">
              <Loader2 size={14} className="text-zinc-500 animate-spin" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Suggestions */}
      {messages.length <= 1 && (
        <div className="px-8 pb-3 flex flex-wrap gap-2 max-w-[800px] mx-auto w-full">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => send(s)} className="text-[11px] px-3 py-1.5 bg-[#111] border border-[#1f1f1f] hover:border-[#e8400c]/30 text-zinc-500 hover:text-zinc-200 rounded-full transition-all">
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="px-8 pb-6 shrink-0 max-w-[800px] mx-auto w-full">
        <div className="flex items-center gap-3 bg-[#111] border border-[#1f1f1f] rounded-2xl px-4 py-3 focus-within:border-[#e8400c]/40 transition-colors">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send()}
            placeholder="Ask your coach anything…"
            className="flex-1 bg-transparent text-sm text-zinc-200 placeholder-zinc-700 outline-none"
          />
          <button onClick={() => send()} disabled={!input.trim() || loading} className="w-8 h-8 rounded-xl bg-[#e8400c] hover:bg-[#ff4d1a] disabled:opacity-30 flex items-center justify-center transition-all shrink-0">
            <Send size={13} strokeWidth={2} className="text-white" />
          </button>
        </div>
      </div>
    </div>
  );
}
