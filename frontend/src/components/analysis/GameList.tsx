'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api/client';
import type { Game } from '@/types';

export function GameList() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get<Game[]>('/games').then(setGames).finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-zinc-400">Loading games…</p>;
  if (!games.length) return <p className="text-zinc-400">No games yet. Import a PGN to get started.</p>;

  return (
    <ul className="space-y-2">
      {games.map((game) => (
        <li key={game.id}>
          <Link
            href={`/analysis?gameId=${game.id}`}
            className="flex items-center justify-between p-4 bg-zinc-900 rounded-lg hover:bg-zinc-800 transition"
          >
            <div>
              <p className="font-medium">{game.white} vs {game.black}</p>
              <p className="text-sm text-zinc-400">{game.opening ?? 'Unknown opening'}</p>
            </div>
            <span className="text-sm font-mono text-amber-400">{game.result}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
