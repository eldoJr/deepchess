'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import type { Game } from '@/types';

const RESULT_STYLE: Record<string, string> = {
  '1-0': 'text-emerald-400',
  '0-1': 'text-red-400',
  '1/2-1/2': 'text-zinc-400',
};

type Filter = 'all' | 'win' | 'loss' | 'draw';

export function GameList() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    apiClient.get<Game[]>('/games')
      .then(setGames)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = games.filter((g) => {
    if (filter === 'win'  && g.result !== '1-0')     return false;
    if (filter === 'loss' && g.result !== '0-1')     return false;
    if (filter === 'draw' && g.result !== '1/2-1/2') return false;
    if (search && !g.white.toLowerCase().includes(search.toLowerCase()) &&
                  !g.black.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const filters: { key: Filter; label: string }[] = [
    { key: 'all',  label: 'All'    },
    { key: 'win',  label: 'Wins'   },
    { key: 'loss', label: 'Losses' },
    { key: 'draw', label: 'Draws'  },
  ];

  if (loading) return (
    <div className="flex items-center gap-2 text-zinc-500 py-8">
      <Loader2 size={14} strokeWidth={1.75} className="animate-spin" />
      <span className="text-sm">Loading games…</span>
    </div>
  );

  if (error) return (
    <div className="py-8 text-sm text-red-400">{error}</div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="flex border border-[#1f1f1f]">
          {filters.map(({ key, label }) => (
            <button key={key} onClick={() => setFilter(key)}
              className={`px-4 h-8 text-xs font-medium transition-colors ${
                filter === key ? 'bg-[#e8400c] text-white' : 'text-zinc-500 hover:text-zinc-200 hover:bg-[#161616]'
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
          className="h-8 px-3 bg-[#111] border border-[#1f1f1f] text-xs text-zinc-300 placeholder-zinc-600 outline-none focus:border-zinc-600 w-48 transition-colors"
        />
        <span className="ml-auto text-[10px] text-zinc-600">{filtered.length} games</span>
      </div>

      <div className="border border-[#1f1f1f] overflow-hidden">
        <div className="grid grid-cols-[2fr_2fr_1fr_2fr_1fr] bg-[#111] border-b border-[#1f1f1f]">
          {['White', 'Black', 'Result', 'Opening', 'Date'].map((h) => (
            <div key={h} className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-600">{h}</div>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-zinc-600">
            {games.length === 0 ? 'No games yet. Import a PGN to get started.' : 'No games match your filter.'}
          </div>
        ) : (
          filtered.map((game, i) => (
            <Link key={game.id} href={`/analysis?gameId=${game.id}`}
              className={`grid grid-cols-[2fr_2fr_1fr_2fr_1fr] hover:bg-[#161616] transition-colors ${
                i !== filtered.length - 1 ? 'border-b border-[#1f1f1f]' : ''
              }`}
            >
              <div className="px-4 py-3 text-xs text-zinc-300 font-medium truncate">{game.white}</div>
              <div className="px-4 py-3 text-xs text-zinc-300 truncate">{game.black}</div>
              <div className={`px-4 py-3 text-xs font-bold font-mono ${RESULT_STYLE[game.result] ?? 'text-zinc-400'}`}>
                {game.result}
              </div>
              <div className="px-4 py-3 text-xs text-zinc-500 truncate">{game.opening ?? '—'}</div>
              <div className="px-4 py-3 text-xs text-zinc-600 font-mono">
                {new Date(game.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
