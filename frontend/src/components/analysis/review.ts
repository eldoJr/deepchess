import {
  accuracyFromLoss,
  classifyMove,
  safeChess,
  winChance,
  type Color,
  type MoveClass,
  type PlyRecord,
  type Score,
} from '@/lib/chess';

export type CountedClass = 'inaccuracy' | 'mistake' | 'blunder';

export interface ReviewResult {
  /** Joined UCI moves; identifies the line this review belongs to. */
  key: string;
  /** Evaluation of every position (White's view), length = plies + 1. */
  scores: Score[];
  classes: MoveClass[];
  accuracy: Record<Color, number | null>;
  counts: Record<Color, Record<CountedClass, number>>;
}

export const REVIEW_DEPTH = 12;

const DECISIVE_CP = 10_000;

export function lineKey(plies: readonly PlyRecord[]): string {
  return plies.map((p) => p.uci).join(' ');
}

/** Exact score for finished positions, or null when the engine must decide. */
export function terminalScore(fen: string): Score | null {
  const game = safeChess(fen);
  if (game.isCheckmate()) return { cp: game.turn() === 'w' ? -DECISIVE_CP : DECISIVE_CP, mate: null };
  if (game.isGameOver()) return { cp: 0, mate: null };
  return null;
}

export function summarise(plies: readonly PlyRecord[], scores: readonly Score[], bestMoves: readonly (string | null)[]): ReviewResult {
  const classes: MoveClass[] = [];
  const losses: Record<Color, number[]> = { white: [], black: [] };
  const counts: ReviewResult['counts'] = {
    white: { inaccuracy: 0, mistake: 0, blunder: 0 },
    black: { inaccuracy: 0, mistake: 0, blunder: 0 },
  };
  plies.forEach((ply, i) => {
    const cls = classifyMove(scores[i], scores[i + 1], ply.color, bestMoves[i] === ply.uci);
    classes.push(cls);
    if (cls === 'inaccuracy' || cls === 'mistake' || cls === 'blunder') counts[ply.color][cls] += 1;
    const sign = ply.color === 'white' ? 1 : -1;
    losses[ply.color].push(Math.max(0, sign * (winChance(scores[i]) - winChance(scores[i + 1]))));
  });
  const accuracy = (side: Color): number | null =>
    losses[side].length === 0 ? null : accuracyFromLoss(losses[side].reduce((a, b) => a + b, 0) / losses[side].length);
  return {
    key: lineKey(plies),
    scores: [...scores],
    classes,
    accuracy: { white: accuracy('white'), black: accuracy('black') },
    counts,
  };
}
