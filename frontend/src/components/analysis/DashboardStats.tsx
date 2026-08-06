'use client';

import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api/client';
import type { Game } from '@/types';

export function DashboardStats() {
  const [games, setGames] = useState<Game[]>([]);

  useEffect(() => {
    apiClient.get<Game[]>('/games').then(setGames).catch(() => {});
  }, []);

  const wins   = games.filter((g) => g.result === '1-0').length;
  const losses = games.filter((g) => g.result === '0-1').length;
  const draws  = games.filter((g) => g.result === '1/2-1/2').length;
  const winRate = games.length ? Math.round((wins / games.length) * 100) : 0;

  const stats = [
    { label: 'Total Games', value: games.length.toString(),  sub: `${wins}W · ${losses}L · ${draws}D` },
    { label: 'Win Rate',    value: `${winRate}%`,            sub: games.length ? `${wins} wins` : 'No games yet' },
    { label: 'Wins',        value: wins.toString(),          sub: 'Games won'   },
    { label: 'Losses',      value: losses.toString(),        sub: 'Games lost'  },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-[#1f1f1f] border border-[#1f1f1f]">
      {stats.map(({ label, value, sub }) => (
        <div key={label} className="bg-[#0a0a0a] px-6 py-5 flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-widest text-zinc-600">{label}</span>
          <span className="text-3xl font-bold font-mono text-zinc-100">{value}</span>
          <span className="text-[10px] text-zinc-600">{sub}</span>
        </div>
      ))}
    </div>
  );
}
