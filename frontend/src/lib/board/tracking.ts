/**
 * Pure piece-identity tracking.
 *
 * Board libraries only know "which piece is on which square". To animate a move
 * we need to know which piece *travelled*, so we diff two positions and assign
 * stable ids: unchanged pieces keep their id, vacated/occupied squares are
 * paired by piece code (closest pair first), promotions reuse the pawn's id so
 * it can morph, and anything left over is a capture (exits) or a new arrival.
 */

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

/** square → piece code such as "wN" or "bP". */
export type PieceMap = Readonly<Record<string, string>>;

export interface TrackedPiece {
  id: string;
  piece: string;
  square: string;
  /** Origin square when this piece moved in the latest transition. */
  from: string | null;
}

export interface Impact {
  square: string;
  capture: boolean;
}

export interface TrackState {
  pieces: TrackedPiece[];
  /** Incremented once per position change; 0 means "first paint". */
  epoch: number;
  /** Landing info for the latest single move (null for jumps and castling). */
  impact: Impact | null;
  /** Monotonic id source. */
  nextId: number;
}

const fileIndex = (sq: string) => FILES.indexOf(sq[0] as (typeof FILES)[number]);
const rankNumber = (sq: string) => Number(sq[1]);

export function squareDistance(a: string, b: string): number {
  return Math.max(Math.abs(fileIndex(a) - fileIndex(b)), Math.abs(rankNumber(a) - rankNumber(b)));
}

function sameLine(a: string, b: string): boolean {
  return a[0] === b[0] || a[1] === b[1];
}

export function createTrack(map: PieceMap): TrackState {
  let nextId = 0;
  const pieces = Object.entries(map).map(([square, piece]) => ({
    id: `p${nextId++}`,
    piece,
    square,
    from: null,
  }));
  return { pieces, epoch: 0, impact: null, nextId };
}

export function advanceTrack(prev: TrackState, next: PieceMap): TrackState {
  const prevBySquare = new Map(prev.pieces.map((p) => [p.square, p] as const));

  const kept: TrackedPiece[] = [];
  const lost: TrackedPiece[] = [];
  for (const p of prev.pieces) {
    if (next[p.square] === p.piece) kept.push({ ...p, from: null });
    else lost.push(p);
  }
  const gained = Object.entries(next).filter(([sq, code]) => prevBySquare.get(sq)?.piece !== code);

  // Pair same-code pieces, closest first; prefer moves along a rank/file on ties.
  type Pair = { g: number; l: number; d: number; line: number };
  const pairs: Pair[] = [];
  gained.forEach(([gsq, gcode], g) => {
    lost.forEach((lp, l) => {
      if (lp.piece === gcode) {
        pairs.push({ g, l, d: squareDistance(lp.square, gsq), line: sameLine(lp.square, gsq) ? 0 : 1 });
      }
    });
  });
  pairs.sort((a, b) => a.d - b.d || a.line - b.line);

  const gUsed = new Set<number>();
  const lUsed = new Set<number>();
  const moved: TrackedPiece[] = [];
  const take = (g: number, l: number) => {
    gUsed.add(g);
    lUsed.add(l);
    moved.push({ id: lost[l].id, piece: gained[g][1], square: gained[g][0], from: lost[l].square });
  };
  for (const { g, l } of pairs) if (!gUsed.has(g) && !lUsed.has(l)) take(g, l);

  // Promotion: an unmatched non-pawn arrival on the back rank adopts the unmatched pawn.
  gained.forEach(([sq, code], g) => {
    if (gUsed.has(g) || code[1] === 'P') return;
    const backRank = code[0] === 'w' ? '8' : '1';
    if (sq[1] !== backRank) return;
    const l = lost.findIndex((lp, i) => !lUsed.has(i) && lp.piece === `${code[0]}P`);
    if (l >= 0) take(g, l);
  });

  let nextId = prev.nextId;
  const arrivals: TrackedPiece[] = [];
  gained.forEach(([square, piece], g) => {
    if (!gUsed.has(g)) arrivals.push({ id: `p${nextId++}`, piece, square, from: null });
  });

  const captured = lost.some((_, i) => !lUsed.has(i));

  // Impact is only meaningful for ordinary moves (1 piece) and castling (2 pieces → king).
  let impact: Impact | null = null;
  if (moved.length >= 1 && moved.length <= 2 && arrivals.length === 0) {
    const lead = [...moved].sort(
      (a, b) => squareDistance(b.from ?? b.square, b.square) - squareDistance(a.from ?? a.square, a.square),
    )[0];
    impact = { square: lead.square, capture: captured };
  }

  return {
    pieces: [...kept, ...moved, ...arrivals],
    epoch: prev.epoch + 1,
    impact,
    nextId,
  };
}

/** Builds a PieceMap from chess.js `board()` output. */
export function pieceMapFromBoard(
  board: ReadonlyArray<ReadonlyArray<{ color: 'w' | 'b'; type: string } | null>>,
): Record<string, string> {
  const map: Record<string, string> = {};
  board.forEach((row, ri) =>
    row.forEach((cell, fi) => {
      if (cell) map[`${FILES[fi]}${RANKS[ri]}`] = `${cell.color}${cell.type.toUpperCase()}`;
    }),
  );
  return map;
}
