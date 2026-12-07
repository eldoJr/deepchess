'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiClient } from '@/lib/api/client';
import { useLibraryStore } from '@/store/libraryStore';
import { useMounted } from '@/components/openings/useMounted';

export interface PostState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** POSTs an empty body to `path` once `enabled`, and again on `reload`. */
export function usePost<T>(path: string, enabled: boolean): PostState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    setLoading(true);
    setError(null);
    apiClient
      .post<T>(path, {})
      .then((r) => {
        if (live) setData(r);
      })
      .catch((e: unknown) => {
        if (live) setError(e instanceof Error ? e.message : 'Request failed');
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [path, enabled, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, loading, error, reload };
}

export interface LocalSnapshot {
  games: number;
  wins: number;
  losses: number;
  draws: number;
  /** ISO timestamp of the newest saved game. */
  lastPlayed: string | null;
}

/** Summary of the games saved on this device. Null until the client has mounted. */
export function useLocalSnapshot(): LocalSnapshot | null {
  const mounted = useMounted();
  const games = useLibraryStore((s) => s.games);
  return useMemo(() => {
    if (!mounted) return null;
    let wins = 0;
    let losses = 0;
    let draws = 0;
    for (const g of games) {
      if (g.result === '1/2-1/2') draws += 1;
      else if (g.playerColor && (g.result === '1-0' || g.result === '0-1')) {
        const whiteWon = g.result === '1-0';
        if (whiteWon === (g.playerColor === 'white')) wins += 1;
        else losses += 1;
      }
    }
    const lastPlayed = games.reduce<string | null>((latest, g) => (latest === null || g.createdAt > latest ? g.createdAt : latest), null);
    return { games: games.length, wins, losses, draws, lastPlayed };
  }, [mounted, games]);
}

export function relativeDay(iso: string | null): string {
  if (!iso) return 'never';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/** One-paragraph read of the local library, used when the server cannot write one. */
export function localInsight(s: LocalSnapshot): string {
  if (s.games === 0) return 'No games are saved on this device yet. Play one against the bots or the coach and this page will start to fill in.';
  const record = s.wins + s.losses + s.draws > 0 ? ` You won ${s.wins}, lost ${s.losses} and drew ${s.draws}.` : '';
  return `${s.games} game${s.games === 1 ? '' : 's'} saved on this device.${record} Last played ${relativeDay(s.lastPlayed)}.`;
}
