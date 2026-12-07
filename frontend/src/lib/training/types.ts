import type { Color, MoveClass, Score } from '@/lib/chess';

export type Outcome = 'win' | 'loss' | 'draw' | 'unknown';

/** A user move that lost a meaningful share of winning chances. */
export interface MinedPosition {
  kind: 'mistake';
  /** `${gameId}:${ply}` */
  id: string;
  gameId: string;
  /** 0-based ply of the user's move. */
  ply: number;
  /** Position before the move. */
  fen: string;
  playedUci: string;
  playedSan: string;
  bestUci: string;
  bestSan: string;
  /** Engine's best continuation from `fen`, in SAN (starts with `bestSan`). */
  bestLine: string[];
  /** White-POV scores before the move and after it. */
  scoreBefore: Score;
  scoreAfter: Score;
  class: MoveClass;
  /** Win-chance points the user gave away. */
  loss: number;
  playerColor: Color;
  opponent: string;
  date: string;
}

/** A position where the user stood clearly better but did not win the game. */
export interface ConversionSpot {
  kind: 'conversion';
  id: string;
  gameId: string;
  ply: number;
  fen: string;
  /** Pawns in the user's favour. */
  advantage: number;
  /** `first` is the earliest winning position, `last` the latest one before it slipped. */
  role: 'first' | 'last';
  outcome: Outcome;
  playerColor: Color;
  opponent: string;
  date: string;
}

/** What the scanner keeps about a game so it can be reviewed later. */
export interface MinedGame {
  id: string;
  opponent: string;
  date: string;
  playerColor: Color;
  outcome: Outcome;
  sans: string[];
  /** Classification of each ply; opponent plies are null. */
  classes: (MoveClass | null)[];
  startFen: string;
}

export interface PositionStats {
  attempts: number;
  successes: number;
  lastSeen: number | null;
  /** Days until the next review. 0 means "review again now". */
  intervalDays: number;
  /** Epoch ms when the position is next due. */
  dueAt: number;
}

export interface ScanResult {
  game: MinedGame;
  mistakes: MinedPosition[];
  conversions: ConversionSpot[];
}
