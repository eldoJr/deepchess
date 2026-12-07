import {
  accuracyFromLoss,
  classifyMove,
  formatLine,
  formatScore,
  opposite,
  parseUci,
  pvToSan,
  safeChess,
  uciToSan,
  winChance,
  type Color,
  type MoveClass,
  type Score,
} from '@/lib/chess';
import type { SearchResult } from '@/lib/engine/engine';

export type CoachLevel = 'quiet' | 'guided' | 'strict';

export interface PlyEntry {
  san: string;
  uci: string;
  from: string;
  to: string;
  color: Color;
  fenBefore: string;
  fenAfter: string;
}

export interface MoveReview {
  ply: number;
  san: string;
  to: string;
  cls: MoveClass;
  before: Score;
  after: Score;
  bestUci: string | null;
  bestSan: string | null;
  bestLine: string;
  /** Winning chances lost by the mover, percentage points, never negative. */
  winLoss: number;
  reason: string;
}

const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const PIECE_NAME: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/** Material balance in pawns from `color`'s point of view. */
export function material(fen: string, color: Color): number {
  const side = color === 'white' ? 'w' : 'b';
  let total = 0;
  for (const row of safeChess(fen).board()) {
    for (const cell of row) {
      if (cell) total += (cell.color === side ? 1 : -1) * PIECE_VALUE[cell.type];
    }
  }
  return total;
}

export function isTerminal(fen: string): boolean {
  const c = safeChess(fen);
  return c.isGameOver();
}

/** Score for a finished position, White's point of view. */
export function terminalScore(fen: string): Score {
  const c = safeChess(fen);
  if (!c.isCheckmate()) return { cp: 0, mate: null };
  return { cp: null, mate: c.turn() === 'w' ? -1 : 1 };
}

function moverSign(mover: Color): 1 | -1 {
  return mover === 'white' ? 1 : -1;
}

/** Mate distance in moves if `mover` is the side delivering mate, else null. */
function mateFor(score: Score, mover: Color): number | null {
  if (score.mate === null || score.mate === 0) return null;
  return score.mate * moverSign(mover) > 0 ? Math.abs(score.mate) : null;
}

function mateAgainst(score: Score, mover: Color): number | null {
  return mateFor(score, opposite(mover));
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

interface ReplyFacts {
  san: string;
  capturedType: string | null;
  capturesOnMovedTo: boolean;
  /** Material for the mover after the opponent's best reply, minus material before the move. */
  materialDelta: number;
}

function replyFacts(entry: PlyEntry, replyUci: string | null): ReplyFacts | null {
  if (!replyUci) return null;
  const c = safeChess(entry.fenAfter);
  try {
    const m = c.move(parseUci(replyUci));
    return {
      san: m.san,
      capturedType: m.captured ?? null,
      capturesOnMovedTo: Boolean(m.captured) && m.to === entry.to,
      materialDelta: material(c.fen(), entry.color) - material(entry.fenBefore, entry.color),
    };
  } catch {
    return null;
  }
}

function buildReason(
  entry: PlyEntry,
  cls: MoveClass,
  before: Score,
  after: Score,
  bestSan: string | null,
  reply: ReplyFacts | null,
  winLoss: number,
): string {
  const mover = entry.color;
  const missedMate = mateFor(before, mover);
  if (missedMate !== null && mateFor(after, mover) === null && cls !== 'best') {
    return `You had a forced mate in ${missedMate}${bestSan ? `. ${bestSan} starts it` : ''}.`;
  }
  const allowed = mateAgainst(after, mover);
  if (allowed !== null && mateAgainst(before, mover) === null) {
    return `This allows mate in ${allowed}${reply ? `, starting with ${reply.san}` : ''}.`;
  }
  const bad = cls === 'inaccuracy' || cls === 'mistake' || cls === 'blunder';
  if (bad && reply) {
    const lost = -reply.materialDelta;
    if (reply.capturesOnMovedTo && reply.capturedType && lost >= 1) {
      return `The ${PIECE_NAME[reply.capturedType]} on ${entry.to} is not safe there. ${reply.san} wins it.`;
    }
    if (lost >= 1) {
      return `${reply.san} wins ${plural(lost, 'point')} of material.`;
    }
  }
  if (bad) {
    const wcBefore = winChance(before);
    const side = mover === 'white' ? wcBefore : 100 - wcBefore;
    if (side >= 60) return `You were clearly better and this lets a large part of that advantage slip.`;
    return `The position gets worse for you by about ${Math.round(winLoss)} points of winning chance.`;
  }
  if (reply && reply.materialDelta >= 1 && cls !== 'good') {
    return `Wins ${plural(reply.materialDelta, 'point')} of material by force.`;
  }
  const now = mover === 'white' ? winChance(after) : 100 - winChance(after);
  const was = mover === 'white' ? winChance(before) : 100 - winChance(before);
  if (cls === 'best') {
    if (now >= 65) return 'The engine\u2019s top choice, and it keeps your advantage.';
    return 'The engine\u2019s top choice here.';
  }
  if (now >= 65) return now > was + 2 ? 'Improves your advantage.' : 'Keeps your advantage.';
  if (now <= 35) return 'Holds on in a difficult position.';
  return 'Keeps the balance.';
}

/** Builds the full review of a user move from the engine results before and after it. */
export function reviewMove(entry: PlyEntry, ply: number, before: SearchResult, after: SearchResult | null): MoveReview {
  const afterScore = after ? after.score : terminalScore(entry.fenAfter);
  const bestUci = before.bestMove;
  const playedBest = bestUci !== null && bestUci === entry.uci;
  const cls = classifyMove(before.score, afterScore, entry.color, playedBest);
  const wcBefore = winChance(before.score);
  const wcAfter = winChance(afterScore);
  const winLoss = Math.max(0, moverSign(entry.color) * (wcBefore - wcAfter));
  const bestSan = bestUci ? uciToSan(entry.fenBefore, bestUci) : null;
  const pv = before.lines[0]?.pv ?? (bestUci ? [bestUci] : []);
  const bestLine = formatLine(entry.fenBefore, pvToSan(entry.fenBefore, pv, 6));
  const reply = replyFacts(entry, after?.bestMove ?? null);
  return {
    ply,
    san: entry.san,
    to: entry.to,
    cls,
    before: before.score,
    after: afterScore,
    bestUci,
    bestSan,
    bestLine,
    winLoss,
    reason: buildReason(entry, cls, before.score, afterScore, bestSan, reply, winLoss),
  };
}

export function isFlagged(cls: MoveClass): boolean {
  return cls === 'mistake' || cls === 'blunder';
}

export function swingLabel(r: MoveReview): string {
  return `${formatScore(r.before)} \u2192 ${formatScore(r.after)}`;
}

export interface GameSummary {
  accuracy: number;
  inaccuracies: number;
  mistakes: number;
  blunders: number;
  bestStreak: number;
  moves: number;
}

export function summarize(reviews: readonly (MoveReview | undefined)[]): GameSummary {
  const done = reviews.filter((r): r is MoveReview => r !== undefined);
  const count = (c: MoveClass) => done.filter((r) => r.cls === c).length;
  let streak = 0;
  let bestStreak = 0;
  for (const r of done) {
    const strong = r.cls === 'best' || r.cls === 'excellent';
    streak = strong ? streak + 1 : 0;
    bestStreak = Math.max(bestStreak, streak);
  }
  const avgLoss = done.length ? done.reduce((s, r) => s + r.winLoss, 0) / done.length : 0;
  return {
    accuracy: done.length ? accuracyFromLoss(avgLoss) : 100,
    inaccuracies: count('inaccuracy'),
    mistakes: count('mistake'),
    blunders: count('blunder'),
    bestStreak,
    moves: done.length,
  };
}
