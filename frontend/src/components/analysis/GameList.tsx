'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Game } from '@/types';

const MOCK_GAMES: Game[] = [
  { id: '1', white: 'Magnus Carlsen', black: 'You', result: '0-1', opening: 'Sicilian Defense — Najdorf', created_at: '2024-06-01' },
  { id: '2', white: 'You', black: 'Hikaru Nakamura', result: '1-0', opening: 'Ruy Lopez — Morphy Defense', created_at: '2024-05-28' },
  { id: '3', white: 'Fabiano Caruana', black: 'You', result: '1/2-1/2', opening: 'Queen\'s Gambit Declined', created_at: '2024-05-20' },
  { id: '4', white: 'You', black: 'Anish Giri', result: '0-1', opening: 'King\'s Indian Defense', created_at: '2024-05-15' },
  { id: '5', white: 'You', black: 'Ian Nepomniachtchi', result: '1-0', opening: 'French Defense — Advance', created_at: '2024-05-10' },
  { id: '6', white: 'Ding Liren', black: 'You', result: '1/2-1/2', opening: 'Catalan Opening', created_at: '2024-05-05' },
];

const RESULT_STYLE: Record<string, string> = {
  '1-0': 'text-emerald-400',
  '0-1': 'text-red-400',
  '1/2-1/2': 'text-zinc-400',
};

const RESULT_LABEL: Record<string, string> = {
  '1-0': 'Win',
  '0-1': 'Loss',
  '1/2-1/2': 'Draw',
};

type Filter = 'all' | 'win' | 'loss' | 'draw';

export function GameList() {
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  const filtered = MOCK_GAMES.filter((g) => {
    if (filter === 'win' && g.result !== '1-0') return false;
    if (filter === 'loss' && g.result !== '0-1') return false;
    if (filter === 'draw' && g.result !== '1/2-1/2') return false;
    if (search && !g.white.toLowerCase().includes(search.toLowerCase()) && !g.black.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'win', label: 'Wins' },
    { key: 'loss', label: 'Losses' },
    { key: 'draw', label: 'Draws' },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex items-center gap-3">
        <div className="flex border border-surface-border">
          {filters.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-4 h-8 text-xs font-medium transition-colors ${
                filter === key
                  ? 'bg-primary text-white'
                  : 'text-zinc-500 hover:text-zinc-200 hover:bg-surface-hover'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search opponent…"
          className="h-8 px-3 bg-surface border border-surface-border text-xs text-zinc-300 placeholder-zinc-600 outline-none focus:border-zinc-600 w-48 transition-colors"
        />
        <span className="ml-auto text-[10px] text-zinc-600">{filtered.length} games</span>
      </div>

      {/* Table */}
      <div className="border border-surface-border overflow-hidden">
        {/* Table header */}
        <div className="grid grid-cols-[2fr_2fr_1fr_2fr_1fr] bg-surface-raised border-b border-surface-border">
          {['White', 'Black', 'Result', 'Opening', 'Date'].map((h) => (
            <div key={h} className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-600">
              {h}
            </div>
          ))}
        </div>

        {/* Rows */}
        {filtered.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-zinc-600">No games found.</div>
        ) : (
          filtered.map((game, i) => {
            const isYouWhite = game.white === 'You';
            const resultLabel = isYouWhite
              ? RESULT_LABEL[game.result]
              : RESULT_LABEL[game.result === '1-0' ? '0-1' : game.result === '0-1' ? '1-0' : '1/2-1/2'];

            return (
              <Link
                key={game.id}
                href={`/analysis?gameId=${game.id}`}
                className={`grid grid-cols-[2fr_2fr_1fr_2fr_1fr] hover:bg-surface-hover transition-colors group ${
                  i !== filtered.length - 1 ? 'border-b border-surface-border' : ''
                }`}
              >
                <div className="px-4 py-3 text-xs text-zinc-300 font-medium truncate">
                  {game.white === 'You' ? <span className="text-zinc-100">{game.white}</span> : game.white}
                </div>
                <div className="px-4 py-3 text-xs text-zinc-300 truncate">
                  {game.black === 'You' ? <span className="text-zinc-100">{game.black}</span> : game.black}
                </div>
                <div className={`px-4 py-3 text-xs font-bold font-mono ${RESULT_STYLE[game.result]}`}>
                  {game.result}
                </div>
                <div className="px-4 py-3 text-xs text-zinc-500 truncate">{game.opening ?? '—'}</div>
                <div className="px-4 py-3 text-xs text-zinc-600 font-mono">
                  {new Date(game.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </div>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
