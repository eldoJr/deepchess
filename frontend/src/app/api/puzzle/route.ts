import { NextRequest, NextResponse } from 'next/server';
import { Chess } from 'chess.js';

export interface LichessPuzzle {
  id: string;
  /** FEN at the start of the puzzle (before solution[0] is played) */
  fen: string;
  /** lastMove that led to the puzzle position (UCI) */
  lastMove: string;
  solution: string[];   // UCI moves e.g. ["d2d4","b6d4"]
  themes: string[];
  rating: number;
  plays: number;
}

/**
 * Derive FEN at the puzzle start position from a PGN string.
 * Lichess initialPly is 0-based: the puzzle position is AFTER initialPly+1 moves.
 * The lastMove that led to the puzzle is history[initialPly] (0-based index).
 */
function fenFromPgn(pgn: string, initialPly: number): { fen: string; lastMove: string } | null {
  try {
    const chess = new Chess();
    chess.loadPgn(pgn);
    const history = chess.history({ verbose: true });
    const replayCount = Math.min(initialPly + 1, history.length);
    const replay = new Chess();
    for (let i = 0; i < replayCount; i++) {
      replay.move(history[i]);
    }
    const lastMoveObj = history[replayCount - 1];
    const lastMove = lastMoveObj ? `${lastMoveObj.from}${lastMoveObj.to}` : '';
    return { fen: replay.fen(), lastMove };
  } catch {
    return null;
  }
}

async function fetchAndNormalize(url: string): Promise<LichessPuzzle | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = await res.json();
    const p = json.puzzle;
    const g = json.game;

    // daily has fen + lastMove directly; /next must derive from pgn
    let fen: string = p.fen ?? '';
    let lastMove: string = p.lastMove ?? '';

    if (!fen && g?.pgn && p.initialPly != null) {
      const derived = fenFromPgn(g.pgn, p.initialPly);
      if (!derived) return null;
      fen = derived.fen;
      lastMove = derived.lastMove;
    }

    if (!fen) return null;

    return {
      id: p.id,
      fen,
      lastMove,
      solution: p.solution,
      themes: p.themes ?? [],
      rating: p.rating,
      plays: p.plays ?? 0,
    };
  } catch {
    return null;
  }
}

const PUZZLE_ID = /^[A-Za-z0-9]{3,12}$/;

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (id !== null && !PUZZLE_ID.test(id)) {
    return NextResponse.json({ error: 'Invalid puzzle id' }, { status: 400 });
  }
  const type = req.nextUrl.searchParams.get('type') ?? 'daily';
  const url = id
    ? `https://lichess.org/api/puzzle/${id}`
    : type === 'daily'
      ? 'https://lichess.org/api/puzzle/daily'
      : 'https://lichess.org/api/puzzle/next';
  const puzzle = await fetchAndNormalize(url);
  if (!puzzle) {
    return NextResponse.json({ error: id ? 'Puzzle not found' : 'Lichess unavailable' }, { status: id ? 404 : 502 });
  }
  return NextResponse.json(puzzle);
}
