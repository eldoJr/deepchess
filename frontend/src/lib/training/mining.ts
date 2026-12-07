import { Chess } from 'chess.js';
import {
  classifyMove,
  parsePgn,
  pliesFromSan,
  pvToSan,
  safeChess,
  scoreToCp,
  START_FEN,
  uciToSan,
  winChance,
  type Color,
  type MoveClass,
  type PlyRecord,
  type Score,
} from '@/lib/chess';
import type { Engine } from '@/lib/engine/engine';
import { BOT_BY_ID } from '@/lib/bots';
import type { LibraryGame } from '@/store/libraryStore';
import type { BotGame } from '@/types';
import type { ConversionSpot, MinedGame, MinedPosition, Outcome, ScanResult } from './types';

export const SCAN_DEPTH = 12;
/** Pawns of advantage that count as "winning" for conversion training. */
export const WINNING_ADVANTAGE = 3;
const MIN_LAST_GAP = 4;

/** A game normalised to what the scanner needs, whatever its source. */
export interface TrainingGame {
  id: string;
  opponent: string;
  date: string;
  playerColor: Color;
  outcome: Outcome;
  startFen: string;
  plies: PlyRecord[];
}

function outcomeFromResult(result: LibraryGame['result'], color: Color): Outcome {
  if (result === '1/2-1/2') return 'draw';
  if (result === '1-0') return color === 'white' ? 'win' : 'loss';
  if (result === '0-1') return color === 'black' ? 'win' : 'loss';
  return 'unknown';
}

export function fromLibraryGame(game: LibraryGame): TrainingGame | null {
  if (!game.playerColor) return null;
  const parsed = parsePgn(game.pgn);
  if (!parsed || parsed.plies.length < 2) return null;
  return {
    id: game.id,
    opponent: game.playerColor === 'white' ? game.black : game.white,
    date: game.createdAt,
    playerColor: game.playerColor,
    outcome: outcomeFromResult(game.result, game.playerColor),
    startFen: parsed.startFen,
    plies: parsed.plies,
  };
}

export function remoteGameId(id: string): string {
  return `remote:${id}`;
}

export function fromBotGame(game: BotGame): TrainingGame | null {
  if (game.status === 'active') return null;
  const plies = pliesFromSan(game.moves);
  if (plies.length < 2) return null;
  const final = safeChess(plies[plies.length - 1].fenAfter);
  let outcome: Outcome = 'unknown';
  if (final.isCheckmate()) {
    const loser: Color = final.turn() === 'w' ? 'white' : 'black';
    outcome = loser === game.playerColor ? 'loss' : 'win';
  } else if (game.status === 'resigned') outcome = 'loss';
  else if (game.status === 'draw') outcome = 'draw';
  return {
    id: remoteGameId(game.id),
    opponent: BOT_BY_ID[game.botId]?.name ?? game.botId,
    date: game.createdAt,
    playerColor: game.playerColor,
    outcome,
    startFen: START_FEN,
    plies,
  };
}

/** Exact score for finished positions, so the engine is never asked about them. */
export function terminalScore(fen: string): Score | null {
  const c = new Chess();
  try {
    c.load(fen);
  } catch {
    return null;
  }
  if (c.isCheckmate()) return { cp: c.turn() === 'w' ? -10_000 : 10_000, mate: null };
  if (c.isDraw() || c.isStalemate()) return { cp: 0, mate: null };
  return null;
}

interface PositionEval {
  score: Score;
  bestUci: string | null;
  pv: string[];
}

async function evaluate(engine: Engine, fen: string): Promise<PositionEval> {
  const terminal = terminalScore(fen);
  if (terminal) return { score: terminal, bestUci: null, pv: [] };
  const res = await engine.search(fen, { depth: SCAN_DEPTH, multipv: 1 });
  return { score: res.score, bestUci: res.bestMove, pv: res.lines[0]?.pv ?? [] };
}

/** Win chance (0..100) from the given colour's point of view. */
export function winChanceFor(score: Score, color: Color): number {
  const w = winChance(score);
  return color === 'white' ? w : 100 - w;
}

export function advantageFor(score: Score, color: Color): number {
  return ((color === 'white' ? 1 : -1) * scoreToCp(score)) / 100;
}

export interface ScanHooks {
  /** Polled between searches. */
  shouldStop: () => boolean;
  onProgress: (done: number, total: number) => void;
}

/**
 * Evaluates every position of a game and extracts the user's mistakes and
 * conversion failures. Resolves null when stopped before completing.
 */
export async function scanGame(engine: Engine, game: TrainingGame, hooks: ScanHooks): Promise<ScanResult | null> {
  const { plies, playerColor } = game;
  const fens = [...plies.map((p) => p.fenBefore), plies[plies.length - 1].fenAfter];
  const evals: PositionEval[] = [];
  for (const fen of fens) {
    const ev = await evaluate(engine, fen);
    if (hooks.shouldStop()) return null;
    evals.push(ev);
    hooks.onProgress(evals.length, fens.length);
  }

  const classes: (MoveClass | null)[] = plies.map(() => null);
  const mistakes: MinedPosition[] = [];
  plies.forEach((ply, i) => {
    if (ply.color !== playerColor) return;
    const before = evals[i];
    const after = evals[i + 1];
    const cls = classifyMove(before.score, after.score, playerColor, before.bestUci === ply.uci);
    classes[i] = cls;
    if ((cls !== 'mistake' && cls !== 'blunder') || !before.bestUci) return;
    const bestLine = pvToSan(ply.fenBefore, before.pv, 8);
    mistakes.push({
      kind: 'mistake',
      id: `${game.id}:${i}`,
      gameId: game.id,
      ply: i,
      fen: ply.fenBefore,
      playedUci: ply.uci,
      playedSan: ply.san,
      bestUci: before.bestUci,
      bestSan: bestLine[0] ?? uciToSan(ply.fenBefore, before.bestUci),
      bestLine,
      scoreBefore: before.score,
      scoreAfter: after.score,
      class: cls,
      loss: Math.max(0, winChanceFor(before.score, playerColor) - winChanceFor(after.score, playerColor)),
      playerColor,
      opponent: game.opponent,
      date: game.date,
    });
  });

  return {
    game: {
      id: game.id,
      opponent: game.opponent,
      date: game.date,
      playerColor,
      outcome: game.outcome,
      sans: plies.map((p) => p.san),
      classes,
      startFen: game.startFen,
    },
    mistakes,
    conversions: findConversions(game, evals),
  };
}

function findConversions(game: TrainingGame, evals: readonly PositionEval[]): ConversionSpot[] {
  if (game.outcome !== 'loss' && game.outcome !== 'draw') return [];
  const winning: number[] = [];
  game.plies.forEach((_, i) => {
    const ev = evals[i];
    if (ev.bestUci && advantageFor(ev.score, game.playerColor) >= WINNING_ADVANTAGE) winning.push(i);
  });
  if (winning.length === 0) return [];
  const picks = [winning[0]];
  const last = winning[winning.length - 1];
  if (last - winning[0] >= MIN_LAST_GAP) picks.push(last);
  return picks.map((ply, k) => ({
    kind: 'conversion',
    id: `${game.id}:c${ply}`,
    gameId: game.id,
    ply,
    fen: game.plies[ply].fenBefore,
    advantage: advantageFor(evals[ply].score, game.playerColor),
    role: k === 0 ? 'first' : 'last',
    outcome: game.outcome,
    playerColor: game.playerColor,
    opponent: game.opponent,
    date: game.date,
  }));
}

