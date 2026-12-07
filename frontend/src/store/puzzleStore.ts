import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Puzzle } from '@/lib/puzzles';

export interface PuzzleAttempt {
  id: string;
  rating: number;
  solved: boolean;
  hinted: boolean;
  timeSecs: number;
  date: string;
  themes: string[];
  puzzle: Puzzle;
}

export interface WoodpeckerCycle {
  n: number;
  timeSecs: number;
  solved: number;
  total: number;
  date: string;
}

export interface WoodpeckerSet {
  id: string;
  createdAt: string;
  puzzles: Puzzle[];
  cycles: WoodpeckerCycle[];
}

interface AttemptInput {
  puzzle: Puzzle;
  solved: boolean;
  hinted: boolean;
  timeSecs: number;
}

interface PuzzleStore {
  attempts: PuzzleAttempt[];
  rating: number;
  streak: number;
  bestStreak: number;
  misses: Puzzle[];
  sets: WoodpeckerSet[];
  recordAttempt: (input: AttemptInput) => void;
  clearMisses: () => void;
  createSet: (puzzles: Puzzle[]) => WoodpeckerSet;
  deleteSet: (id: string) => void;
  addCycle: (setId: string, cycle: Omit<WoodpeckerCycle, 'n' | 'date'>) => void;
}

const START_RATING = 1500;
const K_FACTOR = 24;
const MAX_ATTEMPTS = 200;
const MAX_MISSES = 100;

export function nextRating(rating: number, puzzleRating: number, solved: boolean): number {
  const expected = 1 / (1 + 10 ** ((puzzleRating - rating) / 400));
  return Math.round(rating + K_FACTOR * ((solved ? 1 : 0) - expected));
}

function makeId(): string {
  return `s_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export const usePuzzleStore = create<PuzzleStore>()(
  persist(
    (set) => ({
      attempts: [],
      rating: START_RATING,
      streak: 0,
      bestStreak: 0,
      misses: [],
      sets: [],
      recordAttempt: ({ puzzle, solved, hinted, timeSecs }) =>
        set((s) => {
          const attempt: PuzzleAttempt = {
            id: puzzle.id,
            rating: puzzle.rating,
            solved,
            hinted,
            timeSecs,
            date: new Date().toISOString(),
            themes: puzzle.themes,
            puzzle,
          };
          const rest = s.misses.filter((m) => m.id !== puzzle.id);
          const streak = solved ? s.streak + 1 : 0;
          return {
            attempts: [attempt, ...s.attempts].slice(0, MAX_ATTEMPTS),
            rating: nextRating(s.rating, puzzle.rating, solved),
            streak,
            bestStreak: Math.max(s.bestStreak, streak),
            misses: (solved ? rest : [puzzle, ...rest]).slice(0, MAX_MISSES),
          };
        }),
      clearMisses: () => set({ misses: [] }),
      createSet: (puzzles) => {
        const created: WoodpeckerSet = { id: makeId(), createdAt: new Date().toISOString(), puzzles, cycles: [] };
        set((s) => ({ sets: [created, ...s.sets] }));
        return created;
      },
      deleteSet: (id) => set((s) => ({ sets: s.sets.filter((x) => x.id !== id) })),
      addCycle: (setId, cycle) =>
        set((s) => ({
          sets: s.sets.map((x) =>
            x.id === setId
              ? { ...x, cycles: [...x.cycles, { ...cycle, n: x.cycles.length + 1, date: new Date().toISOString() }] }
              : x,
          ),
        })),
    }),
    { name: 'deepchess-puzzles', version: 1 },
  ),
);

/** False during server render and the first client render, so persisted numbers do not cause a hydration mismatch. */
export function useStoreReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}
