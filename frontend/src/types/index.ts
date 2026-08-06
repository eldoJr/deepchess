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

export interface Bot {
  id: string;
  name: string;
  rating: number;
  depth: number;
  skillLevel: number;
  personality: string;
  description: string;
  style: 'aggressive' | 'positional' | 'tactical' | 'defensive' | 'balanced';
  color: string;
}

export interface BotGame {
  id: string;
  botId: string;
  userId: string;
  fen: string;
  pgn: string;
  playerColor: 'white' | 'black';
  status: 'active' | 'checkmate' | 'draw' | 'resigned';
  moves: string[];
  createdAt: string;
}
