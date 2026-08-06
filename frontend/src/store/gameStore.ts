import { create } from 'zustand';

interface Analysis {
  evaluation: number;
  bestMove: string;
  explanation?: string;
}

interface GameStore {
  fen: string;
  lastMove: [string, string] | null;
  analysis: Analysis | null;
  setFen: (fen: string) => void;
  setLastMove: (move: [string, string]) => void;
  setAnalysis: (analysis: Analysis) => void;
}

export const useGameStore = create<GameStore>((set) => ({
  fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  lastMove: null,
  analysis: null,
  setFen: (fen) => set({ fen }),
  setLastMove: (lastMove) => set({ lastMove }),
  setAnalysis: (analysis) => set({ analysis }),
}));
