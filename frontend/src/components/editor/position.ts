import { Chess, type Color as CjsColor, type Square } from 'chess.js';
import { START_FEN } from '@/lib/chess';

export interface PieceEntry {
  id: number;
  /** Colour letter + piece letter, e.g. "wK" or "bP". Matches /pieces/{code}.svg. */
  code: string;
  square: string;
}

export type CastleFlag = 'K' | 'Q' | 'k' | 'q';

export interface EditorPosition {
  pieces: PieceEntry[];
  turn: 'w' | 'b';
  /** What the user asked for; the effective rights also depend on the pieces. */
  castling: Record<CastleFlag, boolean>;
  enPassant: string | null;
}

export const FILES = 'abcdefgh';
const FEN_RANKS = '87654321';

let nextId = 1;
export const newId = (): number => nextId++;

export function piecesFromPlacement(placement: string): PieceEntry[] | null {
  const rows = placement.split('/');
  if (rows.length !== 8) return null;
  const out: PieceEntry[] = [];
  for (let r = 0; r < 8; r++) {
    let f = 0;
    for (const ch of rows[r]) {
      if (/[1-8]/.test(ch)) {
        f += Number(ch);
      } else if (/[pnbrqkPNBRQK]/.test(ch)) {
        if (f > 7) return null;
        out.push({ id: newId(), code: `${ch === ch.toUpperCase() ? 'w' : 'b'}${ch.toUpperCase()}`, square: `${FILES[f]}${FEN_RANKS[r]}` });
        f += 1;
      } else {
        return null;
      }
    }
    if (f !== 8) return null;
  }
  return out;
}

export function startPosition(): EditorPosition {
  return positionFromFen(START_FEN) as EditorPosition;
}

export function emptyPosition(): EditorPosition {
  return { pieces: [], turn: 'w', castling: { K: false, Q: false, k: false, q: false }, enPassant: null };
}

/** Lenient FEN reader: needs a valid placement, the other fields default. Returns null if it cannot be read. */
export function positionFromFen(fen: string): EditorPosition | null {
  const [placement, turn = 'w', castle = '-', ep = '-'] = fen.trim().split(/\s+/);
  if (!placement) return null;
  const pieces = piecesFromPlacement(placement);
  if (!pieces || (turn !== 'w' && turn !== 'b')) return null;
  return {
    pieces,
    turn,
    castling: { K: castle.includes('K'), Q: castle.includes('Q'), k: castle.includes('k'), q: castle.includes('q') },
    enPassant: /^[a-h][36]$/.test(ep) ? ep : null,
  };
}

function at(pieces: readonly PieceEntry[], square: string): string | undefined {
  return pieces.find((p) => p.square === square)?.code;
}

/** Which castling rights are physically possible with the pieces on the board. */
export function castlingAvailable(pieces: readonly PieceEntry[]): Record<CastleFlag, boolean> {
  const whiteKing = at(pieces, 'e1') === 'wK';
  const blackKing = at(pieces, 'e8') === 'bK';
  return {
    K: whiteKing && at(pieces, 'h1') === 'wR',
    Q: whiteKing && at(pieces, 'a1') === 'wR',
    k: blackKing && at(pieces, 'h8') === 'bR',
    q: blackKing && at(pieces, 'a8') === 'bR',
  };
}

/** Squares where an en-passant capture could be offered for the side to move. */
export function enPassantCandidates(pieces: readonly PieceEntry[], turn: 'w' | 'b'): string[] {
  const out: string[] = [];
  const pawn = turn === 'w' ? 'bP' : 'wP';
  const [pawnRank, targetRank, originRank] = turn === 'w' ? ['5', '6', '7'] : ['4', '3', '2'];
  for (const f of FILES) {
    if (at(pieces, `${f}${pawnRank}`) === pawn && !at(pieces, `${f}${targetRank}`) && !at(pieces, `${f}${originRank}`)) out.push(`${f}${targetRank}`);
  }
  return out;
}

export function effectiveCastling(pos: EditorPosition): string {
  const avail = castlingAvailable(pos.pieces);
  const s = (['K', 'Q', 'k', 'q'] as const).filter((f) => pos.castling[f] && avail[f]).join('');
  return s || '-';
}

export function effectiveEnPassant(pos: EditorPosition): string {
  return pos.enPassant && enPassantCandidates(pos.pieces, pos.turn).includes(pos.enPassant) ? pos.enPassant : '-';
}

export function toFen(pos: EditorPosition): string {
  const rows: string[] = [];
  for (let r = 0; r < 8; r++) {
    let row = '';
    let gap = 0;
    for (let f = 0; f < 8; f++) {
      const code = at(pos.pieces, `${FILES[f]}${FEN_RANKS[r]}`);
      if (!code) {
        gap += 1;
        continue;
      }
      if (gap) row += gap;
      gap = 0;
      row += code[0] === 'w' ? code[1] : code[1].toLowerCase();
    }
    rows.push(row + (gap || ''));
  }
  return `${rows.join('/')} ${pos.turn} ${effectiveCastling(pos)} ${effectiveEnPassant(pos)} 0 1`;
}

/** Returns a human-readable problem with the position, or null when it is legal. */
export function validate(pos: EditorPosition): string | null {
  const count = (code: string) => pos.pieces.filter((p) => p.code === code).length;
  if (count('wK') !== 1) return count('wK') === 0 ? 'White needs a king.' : 'White has more than one king.';
  if (count('bK') !== 1) return count('bK') === 0 ? 'Black needs a king.' : 'Black has more than one king.';
  if (count('wP') > 8 || count('bP') > 8) return 'A side cannot have more than eight pawns.';
  if (pos.pieces.some((p) => p.code[1] === 'P' && (p.square[1] === '1' || p.square[1] === '8'))) return 'Pawns cannot stand on the first or last rank.';
  const fen = toFen(pos);
  let game: Chess;
  try {
    game = new Chess(fen);
  } catch {
    return 'This position is not legal. Check the king placement and castling rights.';
  }
  const idle: CjsColor = pos.turn === 'w' ? 'b' : 'w';
  const idleKing = pos.pieces.find((p) => p.code === `${idle}K`)?.square as Square | undefined;
  if (idleKing && game.isAttacked(idleKing, pos.turn)) return 'The side that is not to move is in check, which cannot happen.';
  return null;
}
