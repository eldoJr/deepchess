import { applyUci, pvToSan, type Score } from '@/lib/chess';
import type { Engine } from '@/lib/engine/engine';
import { SCAN_DEPTH, terminalScore, winChanceFor } from './mining';
import type { MinedPosition } from './types';

export interface Grade {
  uci: string;
  san: string;
  fenAfter: string;
  /** White-POV score after the move. */
  scoreAfter: Score;
  /** Win-chance points lost against the engine's best move (never negative). */
  loss: number;
  isBest: boolean;
  /** Opponent's best continuation after the move, in UCI. */
  replyUci: string[];
  replySan: string[];
}

/** Evaluates a candidate move for a mined position. Resolves null if the move is illegal. */
export async function gradeMove(engine: Engine, position: MinedPosition, uci: string): Promise<Grade | null> {
  const applied = applyUci(position.fen, uci);
  if (!applied) return null;
  const base = { uci: applied.uci, san: applied.san, fenAfter: applied.fen };
  if (applied.uci === position.bestUci) {
    const line = position.bestLine.slice(1);
    return { ...base, scoreAfter: position.scoreBefore, loss: 0, isBest: true, replyUci: [], replySan: line };
  }
  const terminal = terminalScore(applied.fen);
  let scoreAfter: Score;
  let replyUci: string[] = [];
  if (terminal) scoreAfter = terminal;
  else {
    const res = await engine.search(applied.fen, { depth: SCAN_DEPTH, multipv: 1 });
    scoreAfter = res.score;
    replyUci = res.lines[0]?.pv ?? [];
  }
  const color = position.playerColor;
  const loss = Math.max(0, winChanceFor(position.scoreBefore, color) - winChanceFor(scoreAfter, color));
  return {
    ...base,
    scoreAfter,
    loss,
    isBest: false,
    replyUci,
    replySan: pvToSan(applied.fen, replyUci, 6),
  };
}
