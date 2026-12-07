import { Chess } from 'chess.js';
import { applyUci, turnOf, type Color } from '@/lib/chess';

export interface Puzzle {
  id: string;
  /** Position before the opponent's first move (solution[0]). */
  fen: string;
  lastMove: string;
  solution: string[];
  themes: string[];
  rating: number;
  plays: number;
}

export type PuzzleSource = { kind: 'daily' } | { kind: 'next' } | { kind: 'id'; id: string };

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

/** Validates the payload of `/api/puzzle`. */
export function parsePuzzle(data: unknown): Puzzle | null {
  if (!isRecord(data)) return null;
  const { id, fen, lastMove, solution, themes, rating, plays } = data;
  if (typeof id !== 'string' || typeof fen !== 'string' || !isStringArray(solution) || solution.length < 2) return null;
  if (!applyUci(fen, solution[0])) return null;
  return {
    id,
    fen,
    lastMove: typeof lastMove === 'string' ? lastMove : '',
    solution,
    themes: isStringArray(themes) ? themes : [],
    rating: typeof rating === 'number' ? rating : 1500,
    plays: typeof plays === 'number' ? plays : 0,
  };
}

function sourceQuery(source: PuzzleSource): string {
  if (source.kind === 'id') return `id=${encodeURIComponent(source.id)}`;
  return `type=${source.kind}`;
}

export async function fetchPuzzle(source: PuzzleSource, signal?: AbortSignal): Promise<Puzzle> {
  const res = await fetch(`/api/puzzle?${sourceQuery(source)}`, { signal, cache: 'no-store' });
  if (!res.ok) throw new Error(res.status === 404 ? 'That puzzle does not exist.' : 'Lichess did not answer.');
  const puzzle = parsePuzzle(await res.json());
  if (!puzzle) throw new Error('The puzzle data was incomplete.');
  return puzzle;
}

export interface PuzzleStart {
  fen: string;
  lastMove: [string, string];
  solver: Color;
}

/** Position after the opponent's first move, which is what the solver sees. */
export function startPosition(puzzle: Puzzle): PuzzleStart {
  const m = applyUci(puzzle.fen, puzzle.solution[0]);
  const fen = m?.fen ?? puzzle.fen;
  return { fen, lastMove: m ? [m.from, m.to] : [puzzle.solution[0].slice(0, 2), puzzle.solution[0].slice(2, 4)], solver: turnOf(fen) };
}

/** Number of moves the solver has to find. */
export function playerMoveCount(puzzle: Puzzle): number {
  return Math.ceil((puzzle.solution.length - 1) / 2);
}

export function sameMove(played: string, expected: string): boolean {
  if (played.slice(0, 4) !== expected.slice(0, 4)) return false;
  return expected.length < 5 || played[4] === expected[4];
}

export function isCheckmate(fen: string): boolean {
  try {
    return new Chess(fen).isCheckmate();
  } catch {
    return false;
  }
}

/** `mateIn2` becomes `Mate in 2`. */
export function formatTheme(theme: string): string {
  const spaced = theme.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/([0-9])([A-Za-z])/g, '$1 $2');
  const lower = spaced.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function formatClock(totalSecs: number): string {
  const s = Math.max(0, Math.round(totalSecs));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function lichessUrl(id: string): string {
  return `https://lichess.org/training/${encodeURIComponent(id)}`;
}

function readToken(): string | null {
  try {
    const raw = localStorage.getItem('deepchess-auth');
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !isRecord(parsed.state)) return null;
    return typeof parsed.state.token === 'string' ? parsed.state.token : null;
  } catch {
    return null;
  }
}

const HINT_PROMPT =
  "Give me a short hint (2-3 sentences) for this chess puzzle. Don't reveal the move, just the key idea or pattern to look for.";

/** Streams the coach hint. Resolves true when text arrived. */
export async function streamCoachHint(fen: string, onChunk: (text: string) => void, signal: AbortSignal): Promise<boolean> {
  const token = readToken();
  const res = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ fen, messages: [{ role: 'user', content: HINT_PROMPT }] }),
  });
  if (!res.ok || !res.body) return false;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let received = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const raw = line.slice(6).trim();
      if (raw === '[DONE]') return received;
      try {
        const parsed: unknown = JSON.parse(raw);
        if (isRecord(parsed) && typeof parsed.content === 'string' && parsed.content) {
          received = true;
          onChunk(parsed.content);
        }
      } catch {
        continue;
      }
    }
  }
  return received;
}
