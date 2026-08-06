'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Swords, Shield, Brain, Zap, Target, ChevronRight } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import type { Bot } from '@/types';

const BOTS: Bot[] = [
  { id: 'pawn',        name: 'Pawn',        rating: 100,  depth: 1,  skillLevel: 0,  personality: 'A complete beginner. Makes random moves and blunders freely.',       description: 'Perfect for absolute beginners learning piece movement.',  style: 'balanced',    color: '#6b7280' },
  { id: 'squire',      name: 'Squire',      rating: 400,  depth: 2,  skillLevel: 2,  personality: 'Knows basic rules but misses simple tactics.',                        description: 'Understands basic rules. Will hang pieces occasionally.',  style: 'balanced',    color: '#84cc16' },
  { id: 'knight',      name: 'Knight',      rating: 800,  depth: 3,  skillLevel: 5,  personality: 'Plays simple tactics but ignores strategy.',                          description: 'Avoids obvious blunders. Good for casual players.',        style: 'tactical',    color: '#22c55e' },
  { id: 'bishop',      name: 'Bishop',      rating: 1200, depth: 5,  skillLevel: 8,  personality: 'Solid club player. Understands basic strategy.',                      description: 'Club-level play. Handles tactics and basic plans.',        style: 'positional',  color: '#3b82f6' },
  { id: 'rook',        name: 'Rook',        rating: 1600, depth: 8,  skillLevel: 11, personality: 'Aggressive attacker. Loves open files and rook lifts.',               description: 'Strong amateur. Will punish tactical mistakes.',           style: 'aggressive',  color: '#8b5cf6' },
  { id: 'castle',      name: 'Castle',      rating: 1800, depth: 10, skillLevel: 13, personality: 'Solid and defensive. Hard to beat in the endgame.',                   description: 'Advanced amateur. Excellent endgame technique.',           style: 'defensive',   color: '#f59e0b' },
  { id: 'queen',       name: 'Queen',       rating: 2000, depth: 12, skillLevel: 15, personality: 'Tactical genius. Finds combinations most players miss.',              description: 'Expert level. Dangerous in sharp positions.',             style: 'tactical',    color: '#ef4444' },
  { id: 'grandmaster', name: 'Grandmaster', rating: 2400, depth: 15, skillLevel: 17, personality: 'Deep positional understanding. Squeezes every advantage.',            description: 'Near-GM strength. Requires serious preparation.',         style: 'positional',  color: '#e8400c' },
  { id: 'titan',       name: 'Titan',       rating: 2800, depth: 18, skillLevel: 19, personality: 'World-class strength. Plays near-perfect chess.',                     description: 'World champion level. Almost unbeatable.',                style: 'balanced',    color: '#dc2626' },
  { id: 'nemesis',     name: 'Nemesis',     rating: 3200, depth: 20, skillLevel: 20, personality: 'Maximum engine strength. No mercy. No mistakes.',                     description: 'Full Stockfish power. Purely for analysis.',              style: 'balanced',    color: '#991b1b' },
];

const STYLE_ICON: Record<Bot['style'], React.ReactNode> = {
  aggressive: <Swords size={11} strokeWidth={1.75} />,
  defensive:  <Shield size={11} strokeWidth={1.75} />,
  positional: <Brain size={11} strokeWidth={1.75} />,
  tactical:   <Zap size={11} strokeWidth={1.75} />,
  balanced:   <Target size={11} strokeWidth={1.75} />,
};

function getRatingLabel(rating: number) {
  if (rating < 500)  return 'Beginner';
  if (rating < 1000) return 'Novice';
  if (rating < 1400) return 'Intermediate';
  if (rating < 1800) return 'Advanced';
  if (rating < 2200) return 'Expert';
  if (rating < 2500) return 'Master';
  if (rating < 2900) return 'Grandmaster';
  return 'Super-GM';
}

function DifficultyBar({ rating }: { rating: number }) {
  const pct = Math.min(100, (rating / 3200) * 100);
  return (
    <div className="w-full h-0.5 bg-[#1f1f1f]">
      <div className="h-full transition-all" style={{ width: `${pct}%`, background: rating > 2400 ? '#dc2626' : rating > 1600 ? '#e8400c' : rating > 800 ? '#f59e0b' : '#22c55e' }} />
    </div>
  );
}

export function BotGrid() {
  const router = useRouter();
  const [selected, setSelected] = useState<Bot | null>(null);
  const [playerColor, setPlayerColor] = useState<'white' | 'black'>('white');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function startGame() {
    if (!selected) return;
    setLoading(true);
    setError('');
    try {
      const game = await apiClient.post<{ id: string }>('/bots/games', {
        botId: selected.id,
        playerColor,
      });
      console.log('[BotGrid] createBotGame response:', game);
      if (!game?.id) throw new Error(`No game ID in response: ${JSON.stringify(game)}`);
      router.push(`/play/${game.id}`);
    } catch (e: any) {
      console.error('[BotGrid] startGame error:', e);
      setError(e.message ?? 'Failed to start game');
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Bot grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-px bg-[#1f1f1f] border border-[#1f1f1f]">
        {BOTS.map((bot) => {
          const isSelected = selected?.id === bot.id;
          return (
            <button
              key={bot.id}
              onClick={() => setSelected(bot)}
              className={`relative flex flex-col gap-3 p-5 text-left transition-all group ${
                isSelected ? 'bg-[#130a06]' : 'bg-[#0a0a0a] hover:bg-[#111]'
              }`}
            >
              {/* Selected indicator */}
              {isSelected && <span className="absolute top-0 left-0 w-full h-0.5" style={{ background: bot.color }} />}

              {/* Avatar */}
              <div
                className="w-10 h-10 flex items-center justify-center text-lg font-bold"
                style={{ background: `${bot.color}18`, color: bot.color, border: `1px solid ${bot.color}30` }}
              >
                {bot.name[0]}
              </div>

              {/* Info */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-100">{bot.name}</span>
                  <span className="font-mono text-[10px] font-bold" style={{ color: bot.color }}>{bot.rating}</span>
                </div>
                <DifficultyBar rating={bot.rating} />
                <span className="text-[9px] text-zinc-600 uppercase tracking-wider">{getRatingLabel(bot.rating)}</span>
              </div>

              {/* Style badge */}
              <div className="flex items-center gap-1 text-zinc-600">
                {STYLE_ICON[bot.style]}
                <span className="text-[9px] capitalize">{bot.style}</span>
              </div>

              {/* Description on hover */}
              <p className="text-[10px] text-zinc-600 leading-relaxed line-clamp-2">{bot.description}</p>

              {isSelected && (
                <div className="absolute bottom-2 right-2">
                  <ChevronRight size={12} style={{ color: bot.color }} />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Config panel — shown when bot selected */}
      {selected && (
        <div className="border border-[#1f1f1f] bg-[#0d0d0d] flex flex-col md:flex-row">
          {/* Bot detail */}
          <div className="flex-1 p-6 flex flex-col gap-4 border-b md:border-b-0 md:border-r border-[#1f1f1f]">
            <div className="flex items-center gap-4">
              <div
                className="w-14 h-14 flex items-center justify-center text-2xl font-bold"
                style={{ background: `${selected.color}18`, color: selected.color, border: `1px solid ${selected.color}40` }}
              >
                {selected.name[0]}
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-bold text-zinc-100">{selected.name}</h2>
                  <span className="font-mono text-sm font-bold px-2 py-0.5 border" style={{ color: selected.color, borderColor: `${selected.color}40`, background: `${selected.color}10` }}>
                    {selected.rating}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-0.5">{getRatingLabel(selected.rating)}</p>
              </div>
            </div>
            <p className="text-sm text-zinc-400 leading-relaxed">{selected.personality}</p>
            <div className="grid grid-cols-3 gap-px bg-[#1f1f1f] border border-[#1f1f1f]">
              {[
                { label: 'Depth',  value: selected.depth },
                { label: 'Skill',  value: `${selected.skillLevel}/20` },
                { label: 'Style',  value: selected.style },
              ].map(({ label, value }) => (
                <div key={label} className="bg-[#0a0a0a] px-4 py-3 flex flex-col gap-0.5">
                  <span className="text-[9px] uppercase tracking-widest text-zinc-600">{label}</span>
                  <span className="text-xs font-mono font-bold text-zinc-200 capitalize">{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Color + start */}
          <div className="p-6 flex flex-col gap-5 w-full md:w-72">
            <div className="flex flex-col gap-2">
              <span className="text-[10px] uppercase tracking-widest text-zinc-500">Play as</span>
              <div className="flex gap-2">
                {(['white', 'black'] as const).map((c) => (
                  <button
                    key={c}
                    onClick={() => setPlayerColor(c)}
                    className={`flex-1 h-16 flex flex-col items-center justify-center gap-1.5 border transition-all ${
                      playerColor === c ? 'border-[#e8400c] bg-[#130a06]' : 'border-[#1f1f1f] hover:border-zinc-600'
                    }`}
                  >
                    <span className="text-xl">{c === 'white' ? '♔' : '♚'}</span>
                    <span className="text-[10px] uppercase tracking-wider text-zinc-400 capitalize">{c}</span>
                  </button>
                ))}
                <button
                  onClick={() => setPlayerColor(Math.random() > 0.5 ? 'white' : 'black')}
                  className="flex-1 h-16 flex flex-col items-center justify-center gap-1.5 border border-[#1f1f1f] hover:border-zinc-600 transition-all"
                >
                  <span className="text-xl">🎲</span>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400">Random</span>
                </button>
              </div>
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}

            <button
              onClick={startGame}
              disabled={loading}
              className="h-11 bg-[#e8400c] hover:bg-[#ff4d1a] disabled:opacity-50 text-white text-sm font-bold tracking-wide flex items-center justify-center gap-2 transition-colors mt-auto"
            >
              {loading ? 'Starting…' : <><Swords size={14} strokeWidth={2} /> Play vs {selected.name}</>}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
