import { Chess, type Move, type Square } from 'chess.js';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export type Color = 'white' | 'black';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export interface UciParts {
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
}

export interface AppliedMove {
  fen: string;
  san: string;
  uci: string;
  from: Square;
  to: Square;
  captured: boolean;
  check: boolean;
}

export interface PlyRecord {
  /** 0-based ply index. */
  ply: number;
  san: string;
  uci: string;
  from: Square;
  to: Square;
  color: Color;
  fenBefore: string;
  fenAfter: string;
}

export interface ParsedGame {
  headers: Record<string, string>;
  startFen: string;
  plies: PlyRecord[];
}

// ── Basics ────────────────────────────────────────────────────────────────────

export function safeChess(fen?: string): Chess {
  const c = new Chess();
  if (fen) {
    try {
      c.load(fen);
    } catch {
      /* fall back to the starting position */
    }
  }
  return c;
}

export function isValidFen(fen: string): boolean {
  try {
    new Chess(fen);
    return true;
  } catch {
    return false;
  }
}

export function turnOf(fen: string): Color {
  return fen.split(' ')[1] === 'b' ? 'black' : 'white';
}

export function opposite(c: Color): Color {
  return c === 'white' ? 'black' : 'white';
}

export function parseUci(uci: string): UciParts {
  const promo = uci[4] as PromotionPiece | undefined;
  return { from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, ...(promo ? { promotion: promo } : {}) };
}

export function moveToUci(m: Pick<Move, 'from' | 'to' | 'promotion'>): string {
  return `${m.from}${m.to}${m.promotion ?? ''}`;
}

/** Applies a UCI move. Returns null if illegal. */
export function applyUci(fen: string, uci: string): AppliedMove | null {
  const c = safeChess(fen);
  try {
    const m = c.move(parseUci(uci));
    return {
      fen: c.fen(),
      san: m.san,
      uci: moveToUci(m),
      from: m.from,
      to: m.to,
      captured: Boolean(m.captured),
      check: c.isCheck(),
    };
  } catch {
    return null;
  }
}

export function uciToSan(fen: string, uci: string): string {
  return applyUci(fen, uci)?.san ?? uci;
}

/** Converts a UCI principal variation into SAN, stopping at the first illegal move. */
export function pvToSan(fen: string, pv: readonly string[], limit = 12): string[] {
  const c = safeChess(fen);
  const out: string[] = [];
  for (const uci of pv.slice(0, limit)) {
    try {
      out.push(c.move(parseUci(uci)).san);
    } catch {
      break;
    }
  }
  return out;
}

/** Formats SAN moves with move numbers, e.g. "12. Nf3 Nc6 13. Bb5" or "12… Nc6 13. Bb5". */
export function formatLine(fen: string, sans: readonly string[]): string {
  const parts = fen.split(' ');
  let moveNo = Number(parts[5] ?? 1);
  let white = parts[1] !== 'b';
  const out: string[] = [];
  sans.forEach((san, i) => {
    if (white) out.push(`${moveNo}. ${san}`);
    else out.push(i === 0 ? `${moveNo}\u2026 ${san}` : san);
    if (!white) moveNo += 1;
    white = !white;
  });
  return out.join(' ');
}

export function kingSquare(fen: string, color?: Color): Square | null {
  const c = safeChess(fen);
  const side = color ? (color === 'white' ? 'w' : 'b') : c.turn();
  for (const row of c.board()) {
    for (const cell of row) if (cell?.type === 'k' && cell.color === side) return cell.square;
  }
  return null;
}

// ── PGN ───────────────────────────────────────────────────────────────────────

export function parsePgn(pgn: string): ParsedGame | null {
  const c = new Chess();
  try {
    c.loadPgn(pgn.trim());
  } catch {
    return null;
  }
  const headers = Object.fromEntries(
    Object.entries(c.getHeaders()).filter((e): e is [string, string] => typeof e[1] === 'string'),
  );
  const history = c.history({ verbose: true });
  const startFen = headers.FEN ?? START_FEN;
  return {
    headers,
    startFen,
    plies: history.map((m, ply) => ({
      ply,
      san: m.san,
      uci: moveToUci(m),
      from: m.from,
      to: m.to,
      color: m.color === 'w' ? 'white' : 'black',
      fenBefore: m.before,
      fenAfter: m.after,
    })),
  };
}

/** Builds plies from a SAN list (e.g. a bot game's `moves`). */
export function pliesFromSan(sans: readonly string[], startFen = START_FEN): PlyRecord[] {
  const c = safeChess(startFen);
  const out: PlyRecord[] = [];
  for (const san of sans) {
    try {
      const m = c.move(san);
      out.push({
        ply: out.length,
        san: m.san,
        uci: moveToUci(m),
        from: m.from,
        to: m.to,
        color: m.color === 'w' ? 'white' : 'black',
        fenBefore: m.before,
        fenAfter: m.after,
      });
    } catch {
      break;
    }
  }
  return out;
}

export function buildPgn(sans: readonly string[], headers: Record<string, string> = {}, startFen = START_FEN): string {
  const c = safeChess(startFen);
  if (startFen !== START_FEN) {
    c.setHeader('SetUp', '1');
    c.setHeader('FEN', startFen);
  }
  for (const [k, v] of Object.entries(headers)) c.setHeader(k, v);
  for (const san of sans) {
    try {
      c.move(san);
    } catch {
      break;
    }
  }
  return c.pgn();
}

// ── Evaluation ────────────────────────────────────────────────────────────────

/** Score from White's point of view. Exactly one of cp / mate is meaningful. */
export interface Score {
  cp: number | null;
  mate: number | null;
}

const MATE_CP = 10_000;

export function scoreToCp(s: Score): number {
  if (s.mate !== null) return s.mate > 0 ? MATE_CP - s.mate * 10 : -MATE_CP - s.mate * 10;
  return s.cp ?? 0;
}

/** Lichess win-probability model, 0..100 for White. */
export function winChance(s: Score): number {
  if (s.mate !== null) return s.mate > 0 ? 100 : 0;
  const cp = Math.max(-1500, Math.min(1500, s.cp ?? 0));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function formatScore(s: Score | null | undefined): string {
  if (!s) return '0.00';
  if (s.mate !== null) return s.mate === 0 ? '#' : `${s.mate > 0 ? '' : '\u2212'}#${Math.abs(s.mate)}`;
  const v = (s.cp ?? 0) / 100;
  if (Math.abs(v) < 0.005) return '0.00';
  return `${v > 0 ? '+' : '\u2212'}${Math.abs(v).toFixed(2)}`;
}

// ── Move classification ───────────────────────────────────────────────────────

export type MoveClass = 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export interface MoveClassMeta {
  label: string;
  symbol: string;
  /** Tailwind text colour class. */
  tone: string;
  /** CSS colour usable in inline styles. */
  color: string;
}

export const MOVE_CLASS_META: Readonly<Record<MoveClass, MoveClassMeta>> = {
  best: { label: 'Best', symbol: '!!', tone: 'text-good', color: 'rgb(var(--good))' },
  excellent: { label: 'Excellent', symbol: '!', tone: 'text-good', color: 'rgb(var(--good))' },
  good: { label: 'Good', symbol: '', tone: 'text-bone-dim', color: 'rgb(var(--bone-dim))' },
  inaccuracy: { label: 'Inaccuracy', symbol: '?!', tone: 'text-warn', color: 'rgb(var(--warn))' },
  mistake: { label: 'Mistake', symbol: '?', tone: 'text-primary', color: 'rgb(var(--primary))' },
  blunder: { label: 'Blunder', symbol: '??', tone: 'text-bad', color: 'rgb(var(--bad))' },
};

/**
 * Classifies a move by the drop in the mover's winning chances (percentage points),
 * using lichess-style thresholds.
 */
export function classifyMove(before: Score, after: Score, mover: Color, playedBest: boolean): MoveClass {
  if (playedBest) return 'best';
  const sign = mover === 'white' ? 1 : -1;
  const drop = sign * (winChance(before) - winChance(after));
  if (drop >= 15) return 'blunder';
  if (drop >= 10) return 'mistake';
  if (drop >= 5) return 'inaccuracy';
  if (drop <= 1.5) return 'excellent';
  return 'good';
}

/** Accuracy (0..100) from average win-chance loss, lichess formula. */
export function accuracyFromLoss(avgWinLoss: number): number {
  const a = 103.1668 * Math.exp(-0.04354 * avgWinLoss) - 3.1669;
  return Math.max(0, Math.min(100, a));
}
