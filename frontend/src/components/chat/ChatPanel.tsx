'use client';

import { useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { apiClient } from '@/lib/api/client';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export function ChatPanel() {
  const { fen } = useGameStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  async function send() {
    if (!input.trim()) return;
    const question = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: question }]);
    setLoading(true);

    try {
      const { answer } = await apiClient.post<{ answer: string }>('/chat/position', {
        fen,
        question,
        history: messages,
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: answer }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-zinc-900 rounded-lg p-4 flex flex-col gap-3 flex-1 min-h-0">
      <h2 className="font-semibold text-sm uppercase tracking-wider text-zinc-400">Ask AI Coach</h2>

      <div className="flex-1 overflow-y-auto space-y-3 text-sm">
        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'text-right' : 'text-left'}>
            <span className={`inline-block px-3 py-2 rounded-lg max-w-[90%] ${
              m.role === 'user' ? 'bg-amber-500 text-black' : 'bg-zinc-800 text-zinc-100'
            }`}>
              {m.content}
            </span>
          </div>
        ))}
        {loading && <p className="text-zinc-500 text-xs">Thinking…</p>}
      </div>

      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Ask about this position…"
          className="flex-1 bg-zinc-800 rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-amber-500"
        />
        <button
          onClick={send}
          disabled={loading}
          className="px-3 py-2 bg-amber-500 text-black rounded font-medium text-sm disabled:opacity-50"
        >
          Send
        </button>
      </div>
    </div>
  );
}
