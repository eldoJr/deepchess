'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDashboard } from '@/hooks/useDashboard';
import { useEngine } from '@/hooks/useEngine';
import { apiClient } from '@/lib/api/client';
import { EngineAbortError, type Engine } from '@/lib/engine/engine';
import { fromBotGame, fromLibraryGame, remoteGameId, scanGame, type TrainingGame } from '@/lib/training/mining';
import type { ConversionSpot, MinedGame, MinedPosition, PositionStats } from '@/lib/training/types';
import { useLibraryStore, type LibraryGame } from '@/store/libraryStore';
import { useMistakeStore } from '@/store/mistakeStore';
import type { BotGame } from '@/types';

interface Candidate {
  id: string;
  date: string;
  build: () => TrainingGame | null;
}

export interface ScanProgress {
  status: 'booting' | 'scanning' | 'paused' | 'complete';
  /** Games finished (scanned or skipped) out of `total`. */
  done: number;
  total: number;
  /** Opponent of the game being scanned. */
  current: string | null;
  /** Fraction of the current game's positions evaluated. */
  currentFraction: number;
}

export interface MistakeBank {
  /** False until persisted data has been read on the client. */
  ready: boolean;
  mistakes: MinedPosition[];
  conversions: ConversionSpot[];
  games: Record<string, MinedGame>;
  stats: Record<string, PositionStats>;
  engine: Engine | null;
  scan: ScanProgress;
  /** True while the backend game list is still being fetched. */
  sourcesLoading: boolean;
  pause: () => void;
  resume: () => void;
  recordAttempt: (id: string, success: boolean) => void;
}

const byNewest = (a: Candidate, b: Candidate) => b.date.localeCompare(a.date);

/** Fetches finished bot games from the backend, one by one. Failures are silent. */
function useRemoteGames(skip: ReadonlySet<string>): { games: TrainingGame[]; loading: boolean } {
  const dashboard = useDashboard();
  const [games, setGames] = useState<TrainingGame[]>([]);
  const [fetching, setFetching] = useState(false);
  const tried = useRef(new Set<string>());
  const skipRef = useRef(skip);
  skipRef.current = skip;

  const lastGames = dashboard.data?.lastGames;
  useEffect(() => {
    if (!lastGames) return;
    const ids = lastGames
      .filter((g) => g.status !== 'active')
      .map((g) => g.id)
      .filter((id) => !tried.current.has(id) && !skipRef.current.has(id) && !skipRef.current.has(remoteGameId(id)));
    if (ids.length === 0) return;
    let alive = true;
    setFetching(true);
    (async () => {
      for (const id of ids) {
        tried.current.add(id);
        try {
          const raw = await apiClient.get<BotGame>(`/bots/games/${id}`);
          const game = Array.isArray(raw.moves) ? fromBotGame(raw) : null;
          if (alive && game) setGames((prev) => [...prev, game]);
        } catch {
          /* the backend is optional */
        }
        if (!alive) return;
      }
      if (alive) setFetching(false);
    })();
    return () => {
      alive = false;
      setFetching(false);
      ids.forEach((id) => tried.current.delete(id));
    };
  }, [lastGames]);

  return { games, loading: dashboard.loading || fetching };
}

function libraryCandidates(library: readonly LibraryGame[]): Candidate[] {
  return library
    .filter((g) => g.playerColor !== null)
    .map((g) => ({ id: g.id, date: g.createdAt, build: () => fromLibraryGame(g) }));
}

/**
 * Single entry point for the training pages: gathers games (local library plus
 * best-effort backend), scans unscanned ones with the browser engine in the
 * background, and exposes the mined results.
 */
export function useMistakeBank(): MistakeBank {
  const engine = useEngine();
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [skipped, setSkipped] = useState<readonly string[]>([]);
  const [current, setCurrent] = useState<{ opponent: string; fraction: number } | null>(null);

  const library = useLibraryStore((s) => s.games);
  const games = useMistakeStore((s) => s.games);
  const mistakes = useMistakeStore((s) => s.mistakes);
  const conversions = useMistakeStore((s) => s.conversions);
  const stats = useMistakeStore((s) => s.stats);
  const commitScan = useMistakeStore((s) => s.commitScan);
  const recordAttempt = useMistakeStore((s) => s.recordAttempt);

  useEffect(() => setReady(true), []);

  const knownRemoteIds = useMemo(
    () => new Set([...library.flatMap((g) => (g.remoteId ? [g.remoteId] : [])), ...Object.keys(games)]),
    [library, games],
  );
  const remote = useRemoteGames(knownRemoteIds);

  const candidates = useMemo<Candidate[]>(
    () =>
      [
        ...libraryCandidates(library),
        ...remote.games.map((g) => ({ id: g.id, date: g.date, build: () => g })),
      ].sort(byNewest),
    [library, remote.games],
  );

  const pending = useMemo(
    () => candidates.filter((c) => !games[c.id] && !skipped.includes(c.id)),
    [candidates, games, skipped],
  );
  const hasPending = ready && pending.length > 0;
  const pendingRef = useRef(pending);
  pendingRef.current = pending;

  useEffect(() => {
    if (!engine || paused || !hasPending) return;
    let stop = false;
    const attempted = new Set<string>();
    (async () => {
      while (!stop) {
        const next = pendingRef.current.find((c) => !attempted.has(c.id));
        if (!next) break;
        attempted.add(next.id);
        const game = next.build();
        if (!game) {
          setSkipped((s) => [...s, next.id]);
          continue;
        }
        setCurrent({ opponent: game.opponent, fraction: 0 });
        try {
          const result = await scanGame(engine, game, {
            shouldStop: () => stop,
            onProgress: (d, t) => setCurrent({ opponent: game.opponent, fraction: d / t }),
          });
          if (!result) break;
          commitScan(result);
        } catch (e) {
          if (e instanceof EngineAbortError) break;
          setSkipped((s) => [...s, next.id]);
        }
      }
      if (!stop) setCurrent(null);
    })();
    return () => {
      stop = true;
    };
  }, [engine, paused, hasPending, commitScan]);

  const total = candidates.length;
  const done = total - pending.length;
  let status: ScanProgress['status'] = 'complete';
  if (pending.length > 0) status = paused ? 'paused' : engine ? 'scanning' : 'booting';

  const scan: ScanProgress = {
    status,
    done,
    total,
    current: status === 'scanning' ? (current?.opponent ?? null) : null,
    currentFraction: status === 'scanning' ? (current?.fraction ?? 0) : 0,
  };

  const pause = useCallback(() => setPaused(true), []);
  const resume = useCallback(() => setPaused(false), []);

  return {
    ready,
    mistakes: ready ? mistakes : [],
    conversions: ready ? conversions : [],
    games: ready ? games : {},
    stats,
    engine,
    scan,
    sourcesLoading: remote.loading,
    pause,
    resume,
    recordAttempt,
  };
}
