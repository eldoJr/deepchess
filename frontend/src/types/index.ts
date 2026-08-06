export interface Game {
  id: string;
  white: string;
  black: string;
  result: string;
  opening: string | null;
  created_at: string;
}

export interface MoveAnalysis {
  move: string;
  from: string;
  to: string;
  fen: string;
  classification: 'brilliant' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';
  evalDelta: number;
  explanation?: string;
}

export interface GameAnalysis {
  moves: MoveAnalysis[];
  opening: string;
  blunders: number;
  mistakes: number;
  inaccuracies: number;
  summary: string;
}
