import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { nextStats } from '@/lib/training/srs';
import type { ConversionSpot, MinedGame, MinedPosition, PositionStats, ScanResult } from '@/lib/training/types';

interface MistakeStore {
  /** Scanned games keyed by id. */
  games: Record<string, MinedGame>;
  mistakes: MinedPosition[];
  conversions: ConversionSpot[];
  stats: Record<string, PositionStats>;
  commitScan: (result: ScanResult) => void;
  recordAttempt: (id: string, success: boolean) => void;
}

/** Mined mistakes, conversion spots and spaced-repetition progress (localStorage). */
export const useMistakeStore = create<MistakeStore>()(
  persist(
    (set) => ({
      games: {},
      mistakes: [],
      conversions: [],
      stats: {},
      commitScan: ({ game, mistakes, conversions }) =>
        set((s) => ({
          games: { ...s.games, [game.id]: game },
          mistakes: [...s.mistakes.filter((m) => m.gameId !== game.id), ...mistakes],
          conversions: [...s.conversions.filter((c) => c.gameId !== game.id), ...conversions],
        })),
      recordAttempt: (id, success) =>
        set((s) => ({ stats: { ...s.stats, [id]: nextStats(s.stats[id], success, Date.now()) } })),
    }),
    { name: 'deepchess-mistakes', version: 1 },
  ),
);
