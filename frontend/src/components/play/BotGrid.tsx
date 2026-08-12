'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Swords, Shield, Brain, Zap, Target,
  Clock, ChevronRight, Shuffle,
} from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import type { Bot } from '@/types';

// ── Data ──────────────────────────────────────────────────────────────────────

const BOTS: Bot[] = [
  { id: 'pawn',        name: 'Pawn',        rating: 100,  depth: 1,  skillLevel: 0,  personality: 'A complete beginner. Makes random moves and blunders freely.',            description: 'Perfect for absolute beginners learning piece movement.',  style: 'balanced',   color: '#6b7280' },
  { id: 'squire',      name: 'Squire',      rating: 400,  depth: 2,  skillLevel: 2,  personality: 'Knows basic rules but misses simple tactics.',                             description: 'Understands basic rules. Will hang pieces occasionally.',  style: 'balanced',   color: '#84cc16' },
  { id: 'knight',      name: 'Knight',      rating: 800,  depth: 3,  skillLevel: 5,  personality: 'Plays simple tactics but ignores strategy.',                               description: 'Avoids obvious blunders. Good for casual players.',        style: 'tactical',   color: '#22c55e' },
  { id: 'bishop',      name: 'Bishop',      rating: 1200, depth: 5,  skillLevel: 8,  personality: 'Solid club player. Understands basic strategy.',                           description: 'Club-level play. Handles tactics and basic plans.',        style: 'positional', color: '#3b82f6' },
  { id: 'rook',        name: 'Rook',        rating: 1600, depth: 8,  skillLevel: 11, personality: 'Aggressive attacker. Loves open files and rook lifts.',                    description: 'Strong amateur. Will punish tactical mistakes.',           style: 'aggressive', color: '#8b5cf6' },
  { id: 'castle',      name: 'Castle',      rating: 1800, depth: 10, skillLevel: 13, personality: 'Solid and defensive. Hard to beat in the endgame.',                        description: 'Advanced amateur. Excellent endgame technique.',           style: 'defensive',  color: '#f59e0b' },
  { id: 'queen',       name: 'Queen',       rating: 2000, depth: 12, skillLevel: 15, personality: 'Tactical genius. Finds combinations most players miss.',                   description: 'Expert level. Dangerous in sharp positions.',             style: 'tactical',   color: '#ef4444' },
  { id: 'grandmaster', name: 'Grandmaster', rating: 2400, depth: 15, skillLevel: 17, personality: 'Deep positional understanding. Squeezes every advantage.',                 description: 'Near-GM strength. Requires serious preparation.',         style: 'positional', color: '#e8400c' },
  { id: 'titan',       name: 'Titan',       rating: 2800, depth: 18, skillLevel: 19, personality: 'World-class strength. Plays near-perfect chess.',                          description: 'World champion level. Almost unbeatable.',                style: 'balanced',   color: '#dc2626' },
  { id: 'nemesis',     name: 'Nemesis',     rating: 3200, depth: 20, skillLevel: 20, personality: 'Maximum engine strength. No mercy. No mistakes.',                          description: 'Full Stockfish power. Purely for analysis.',              style: 'balanced',   color: '#991b1b' },
];

const TIME_CONTROLS = [
  { label: '1+0',  display: '1 min',    category: 'Bullet'  },
  { label: '2+1',  display: '2+1',      category: 'Bullet'  },
  { label: '3+0',  display: '3 min',    category: 'Blitz'   },
  { label: '3+2',  display: '3+2',      category: 'Blitz'   },
  { label: '5+0',  display: '5 min',    category: 'Blitz'   },
  { label: '10+0', display: '10 min',   category: 'Rapid'   },
  { label: '15+10',display: '15+10',    category: 'Rapid'   },
  { label: '30+0', display: '30 min',   category: 'Classical'},
  { label: '∞',    display: 'Unlimited',category: 'Custom'  },
];

const STYLE_META: Record<Bot['style'], { icon: React.ElementType; color: string }> = {
  aggressive: { icon: Swords,  color: '#ef4444' },
  defensive:  { icon: Shield,  color: '#3b82f6' },
  positional: { icon: Brain,   color: '#8b5cf6' },
  tactical:   { icon: Zap,     color: '#f59e0b' },
  balanced:   { icon: Target,  color: '#6b7280' },
};

function ratingLabel(r: number) {
  if (r < 500)  return 'Beginner';
  if (r < 1000) return 'Novice';
  if (r < 1400) return 'Intermediate';
  if (r < 1800) return 'Advanced';
  if (r < 2200) return 'Expert';
  if (r < 2500) return 'Master';
  if (r < 2900) return 'Grandmaster';
  return 'Super-GM';
}

function ratingColor(r: number) {
  if (r >= 2400) return '#ef4444';
  if (r >= 1800) return '#e8400c';
  if (r >= 1200) return '#f59e0b';
  if (r >= 600)  return '#22c55e';
  return '#6b7280';
}

// ── Sub-components ────────────────────────────────────────────────────────────

function BotCard({ bot, selected, onClick }: { bot: Bot; selected: boolean; onClick: () => void }) {
  const StyleIcon = STYLE_META[bot.style].icon;
  const pct = Math.min(100, (bot.rating / 3200) * 100);

  return (
    <button
      onClick={onClick}
      className={`relative flex flex-col gap-3 p-4 text-left transition-all duration-150 border ${
        selected
          ? 'bg-[#130a06] border-[#e8400c]/40'
          : 'bg-[#0d0d0d] border-[#1a1a1a] hover:bg-[#111] hover:border-[#2a2a2a]'
      }`}
    >
      {/* Top accent */}
      {selected && (
        <span className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: bot.color }} />
      )}

      {/* Avatar + rating */}
      <div className="flex items-start justify-between">
        <div
          className="w-10 h-10 flex items-center justify-center text-base font-black rounded-xl"
          style={{ background: `${bot.color}18`, color: bot.color, border: `1px solid ${bot.color}30` }}
        >
          {bot.name[0]}
        </div>
        <span
          className="font-mono text-xs font-bold px-1.5 py-0.5 rounded"
          style={{ color: ratingColor(bot.rating), background: `${ratingColor(bot.rating)}15` }}
        >
          {bot.rating}
        </span>
      </div>

      {/* Name + label */}
      <div>
        <p className="text-xs font-bold text-zinc-100 leading-tight">{bot.name}</p>
        <p className="text-[9px] text-zinc-600 mt-0.5 uppercase tracking-wider">{ratingLabel(bot.rating)}</p>
      </div>

      {/* Difficulty bar */}
      <div className="w-full h-[3px] bg-[#1a1a1a] rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: bot.color }} />
      </div>

      {/* Style */}
      <div className="flex items-center gap-1.5">
        <StyleIcon size={10} strokeWidth={2} style={{ color: STYLE_META[bot.style].color }} />
        <span className="text-[9px] text-zinc-600 capitalize">{bot.style}</span>
      </div>

      {selected && (
        <ChevronRight size={11} strokeWidth={2} className="absolute bottom-3 right-3 text-[#e8400c]" />
      )}
    </button>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

export function BotGrid() {
  const router = useRouter();
  const [selected, setSelected] = useState<Bot | null>(null);
  const [playerColor, setPlayerColor] = useState<'white' | 'black' | 'random'>('white');
  const [tc, setTc] = useState(TIME_CONTROLS[3]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function startGame() {
    if (!selected) return;
    setLoading(true);
    setError('');
    const color = playerColor === 'random'
      ? (Math.random() > 0.5 ? 'white' : 'black')
      : playerColor;
    try {
      const game = await apiClient.post<{ id: string }>('/bots/games', { botId: selected.id, playerColor: color });
      if (!game?.id) throw new Error('No game ID returned');
      router.push(`/play/${game.id}`);
    } catch (e: any) {
      setError(e.message ?? 'Failed to start game');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex flex-col">

      {/* ── Page header ── */}
      <div className="border-b border-[#1a1a1a] px-8 py-6 shrink-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Play vs AI</span>
        </div>
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-2xl font-bold text-zinc-100 tracking-tight">Choose Your Opponent</h1>
            <p className="text-sm text-zinc-600 mt-0.5">10 bots · 100 to 3200 Elo · pick your challenge</p>
          </div>
          {selected && (
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span className="font-medium text-zinc-300">{selected.name}</span>
              <span>selected</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">

        {/* ── Left: bot grid ── */}
        <div className="flex-1 overflow-y-auto px-8 py-6">

          {/* Time control strip */}
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <Clock size={12} strokeWidth={2} className="text-zinc-600" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Time Control</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TIME_CONTROLS.map((t) => (
                <button
                  key={t.label}
                  onClick={() => setTc(t)}
                  className={`px-3 py-1.5 text-[10px] font-semibold border transition-all ${
                    tc.label === t.label
                      ? 'bg-[#e8400c]/10 border-[#e8400c]/40 text-[#e8400c]'
                      : 'bg-[#0d0d0d] border-[#1a1a1a] text-zinc-500 hover:border-[#2a2a2a] hover:text-zinc-300'
                  }`}
                >
                  <span className="font-mono">{t.display}</span>
                  <span className={`ml-1.5 text-[8px] uppercase tracking-wider ${tc.label === t.label ? 'text-[#e8400c]/70' : 'text-zinc-700'}`}>
                    {t.category}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Bot grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
            {BOTS.map((bot) => (
              <BotCard
                key={bot.id}
                bot={bot}
                selected={selected?.id === bot.id}
                onClick={() => setSelected(bot)}
              />
            ))}
          </div>
        </div>

        {/* ── Right: config panel ── */}
        <div className={`w-72 shrink-0 border-l border-[#1a1a1a] flex flex-col bg-[#0d0d0d] transition-all duration-200 ${selected ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>

          {selected ? (
            <>
              {/* Bot detail */}
              <div className="p-5 border-b border-[#1a1a1a]">
                <div className="flex items-center gap-3 mb-4">
                  <div
                    className="w-12 h-12 flex items-center justify-center text-xl font-black rounded-xl shrink-0"
                    style={{ background: `${selected.color}18`, color: selected.color, border: `1px solid ${selected.color}35` }}
                  >
                    {selected.name[0]}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-zinc-100">{selected.name}</p>
                    <p className="text-[10px] text-zinc-600">{ratingLabel(selected.rating)}</p>
                  </div>
                  <span
                    className="ml-auto font-mono text-sm font-bold px-2 py-0.5 rounded"
                    style={{ color: ratingColor(selected.rating), background: `${ratingColor(selected.rating)}15` }}
                  >
                    {selected.rating}
                  </span>
                </div>

                <p className="text-[11px] text-zinc-500 leading-relaxed mb-4">{selected.personality}</p>

                {/* Stats row */}
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { label: 'Depth',  value: String(selected.depth) },
                    { label: 'Skill',  value: `${selected.skillLevel}/20` },
                    { label: 'Style',  value: selected.style },
                  ].map(({ label, value }) => (
                    <div key={label} className="bg-[#111] border border-[#1a1a1a] px-2 py-2 flex flex-col gap-0.5">
                      <span className="text-[8px] uppercase tracking-widest text-zinc-700">{label}</span>
                      <span className="text-[10px] font-mono font-bold text-zinc-300 capitalize">{value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Color picker */}
              <div className="p-5 border-b border-[#1a1a1a]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-600 mb-3">Play as</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { value: 'white',  label: 'White', symbol: '♔' },
                    { value: 'black',  label: 'Black', symbol: '♚' },
                    { value: 'random', label: 'Random', symbol: '⚄' },
                  ] as const).map(({ value, label, symbol }) => (
                    <button
                      key={value}
                      onClick={() => setPlayerColor(value)}
                      className={`flex flex-col items-center gap-1.5 py-3 border transition-all ${
                        playerColor === value
                          ? 'border-[#e8400c]/50 bg-[#e8400c]/8 text-zinc-100'
                          : 'border-[#1a1a1a] text-zinc-500 hover:border-[#2a2a2a] hover:text-zinc-300'
                      }`}
                    >
                      <span className="text-lg leading-none">{symbol}</span>
                      <span className="text-[9px] uppercase tracking-wider font-semibold">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Time control summary */}
              <div className="px-5 py-3 border-b border-[#1a1a1a] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock size={12} strokeWidth={1.75} className="text-zinc-600" />
                  <span className="text-[10px] text-zinc-600 uppercase tracking-widest font-bold">Time</span>
                </div>
                <span className="font-mono text-xs font-bold text-zinc-300">{tc.display} <span className="text-zinc-600 font-normal">· {tc.category}</span></span>
              </div>

              {/* Error */}
              {error && (
                <p className="mx-5 mt-3 text-[10px] text-red-400 bg-red-400/10 border border-red-400/20 px-3 py-2">
                  {error}
                </p>
              )}

              {/* CTA */}
              <div className="p-5 mt-auto">
                <button
                  onClick={startGame}
                  disabled={loading}
                  className="w-full h-11 bg-[#e8400c] hover:bg-[#ff4d1a] disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  {loading
                    ? <span className="text-xs">Starting…</span>
                    : <><Swords size={14} strokeWidth={2} /> Play vs {selected.name}</>
                  }
                </button>
                <button
                  onClick={() => setSelected(null)}
                  className="w-full mt-2 h-8 text-[10px] text-zinc-600 hover:text-zinc-300 border border-[#1a1a1a] hover:border-[#2a2a2a] transition-all"
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
              <div className="w-12 h-12 border border-[#1a1a1a] flex items-center justify-center">
                <Shuffle size={18} strokeWidth={1.5} className="text-zinc-700" />
              </div>
              <p className="text-xs text-zinc-600 leading-relaxed">Select a bot from the grid to configure your game.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
