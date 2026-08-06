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

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; email: string; username: string };
    }
  }
}
