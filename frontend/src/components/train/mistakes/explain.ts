import type { PieceSymbol, Square } from 'chess.js';
import { applyUci, formatLine, formatScore, safeChess, type Color, type Score } from '@/lib/chess';
import type { MinedPosition } from '@/lib/training/types';

const VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAMES: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

/** Flips a White-POV score to the given colour's point of view. */
export function scoreFor(score: Score, color: Color): Score {
  if (color === 'white') return score;
  return { cp: score.cp === null ? null : -score.cp, mate: score.mate === null ? null : -score.mate };
}

/** Material balance in pawns from `color`'s point of view. */
function balance(fen: string, color: Color): number {
  const mine = color === 'white' ? 'w' : 'b';
  let total = 0;
  for (const row of safeChess(fen).board()) {
    for (const cell of row) if (cell) total += (cell.color === mine ? 1 : -1) * VALUES[cell.type];
  }
  return total;
}

/** Position after the first `plies` moves of `line`, starting from `fen`. */
function playOut(fen: string, line: readonly string[], plies: number): string {
  let current = fen;
  for (const uci of line.slice(0, plies)) {
    const next = applyUci(current, uci);
    if (!next) break;
    current = next.fen;
  }
  return current;
}

/**
 * Plain-language explanation of a mined mistake, built from stored data.
 * `refutation` is the opponent's best continuation after the played move (UCI), when known.
 */
export function explainMistake(p: MinedPosition, refutation: readonly string[] = []): string[] {
  const before = scoreFor(p.scoreBefore, p.playerColor);
  const after = scoreFor(p.scoreAfter, p.playerColor);
  const out: string[] = [
    `Your evaluation fell from ${formatScore(before)} to ${formatScore(after)}, giving away ${Math.round(p.loss)} points of winning chances.`,
  ];

  let explained = false;
  if (before.mate !== null && before.mate > 0 && !(after.mate !== null && after.mate > 0)) {
    out.push(`You had a forced mate in ${before.mate}, and ${p.playedSan} let it go.`);
    explained = true;
  } else if (after.mate !== null && after.mate < 0) {
    out.push(`${p.playedSan} walks into a forced mate in ${Math.abs(after.mate)}.`);
    explained = true;
  }

  const afterMove = applyUci(p.fen, p.playedUci);
  if (afterMove && refutation.length > 0) {
    const reply = applyUci(afterMove.fen, refutation[0]);
    const moved = safeChess(p.fen).get(p.playedUci.slice(0, 2) as Square);
    const delta = balance(playOut(afterMove.fen, refutation, 2), p.playerColor) - balance(p.fen, p.playerColor);
    if (reply?.captured && reply.to === p.playedUci.slice(2, 4) && moved && delta <= -2) {
      out.push(`The ${NAMES[moved.type]} you moved to ${reply.to} was left hanging: ${reply.san} wins it.`);
      explained = true;
    } else if (reply && delta <= -1.5) {
      out.push(`After ${reply.san} you are about ${Math.abs(Math.round(delta))} points down in material.`);
      explained = true;
    }
  }

  if (!explained) {
    out.push(`No piece is lost straight away, so the damage is positional: the position after ${p.playedSan} is simply worse for you.`);
  }

  out.push(
    p.bestLine.length > 1
      ? `${p.bestSan} was best (${formatScore(before)}). The engine line runs ${formatLine(p.fen, p.bestLine)}.`
      : `${p.bestSan} was best (${formatScore(before)}).`,
  );
  return out;
}
