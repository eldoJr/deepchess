import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Color } from '@/lib/chess';

export type GameSource = 'import' | 'bot' | 'coach';
export type GameResult = '1-0' | '0-1' | '1/2-1/2' | '*';

export interface LibraryGame {
  id: string;
  pgn: string;
  white: string;
  black: string;
  result: GameResult;
  /** Which side the user played, if known. */
  playerColor: Color | null;
  source: GameSource;
  opening: string | null;
  createdAt: string;
  /** Id of the same game on the backend, when it was also saved there. */
  remoteId?: string;
}

interface LibraryStore {
  games: LibraryGame[];
  add: (game: Omit<LibraryGame, 'id' | 'createdAt'> & Partial<Pick<LibraryGame, 'id' | 'createdAt'>>) => LibraryGame;
  remove: (id: string) => void;
  get: (id: string) => LibraryGame | undefined;
}

function makeId(): string {
  return `g_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Local game library (persisted in localStorage). Every game the user plays
 * or imports lands here so training modes work even without the backend.
 */
export const useLibraryStore = create<LibraryStore>()(
  persist(
    (set, get) => ({
      games: [],
      add: (g) => {
        const game: LibraryGame = { ...g, id: g.id ?? makeId(), createdAt: g.createdAt ?? new Date().toISOString() };
        set((s) => ({ games: [game, ...s.games.filter((x) => x.id !== game.id)].slice(0, 500) }));
        return game;
      },
      remove: (id) => set((s) => ({ games: s.games.filter((g) => g.id !== id) })),
      get: (id) => get().games.find((g) => g.id === id || g.remoteId === id),
    }),
    { name: 'deepchess-library', version: 1 },
  ),
);
