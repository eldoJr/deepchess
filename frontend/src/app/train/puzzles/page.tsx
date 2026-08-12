'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Target, CheckCircle2, XCircle, ChevronRight, Lightbulb,
  RotateCcw, Loader2, BrainCircuit, Trophy, Flame, Eye,
} from 'lucide-react';
import { Chess } from 'chess.js';
import { PuzzleBoard } from '@/components/board/PuzzleBoard';
import { apiClient } from '@/lib/api/client';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// ── Types ─────────────────────────────────────────────────────────────────────

interface LichessPuzzle {
  id: string;
  fen: string;
  lastMove: string;
  solution: string[];
  themes: string[];
  rating: number;
  plays: number;
}

type PuzzlePhase = 'loading' | 'playing' | 'correct' | 'wrong' | 'revealed';

// ── Helpers ───────────────────────────────────────────────────────────────────

function uciParts(uci: string): { from: string; to: string; promo?: string } {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promo: uci.length === 5 ? uci[4] : undefined,
  };
}

function applyUci(fen: string, uci: string): string {
  const chess = new Chess(fen);
  const { from, to, promo } = uciParts(uci);
  chess.move({ from: from as any, to: to as any, promotion: promo as any });
  return chess.fen();
}

/** Who should be solving: the side to move after the opponent's first move */
function solverColor(fen: string): 'white' | 'black' {
  try {
    return new Chess(fen).turn() === 'w' ? 'white' : 'black';
  } catch {
    return 'white';
  }
}

// ── Skeleton ──────────────────────────────────────────────────────────────────

function Sk({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-[#1a1a1a] rounded-xl ${className}`} />;
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <span className="w-0.5 h-4 bg-[#e8400c]" />
      <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">{children}</span>
    </div>
  );
}

// ── LLM Hint ─────────────────────────────────────────────────────────────────

function HintPanel({ fen, onClose }: { fen: string; onClose: () => void }) {
  const [text, setText] = useState('');
  const [done, setDone] = useState(false);
  const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

  useEffect(() => {
    let cancelled = false;
    const token = (() => {
      try { return JSON.parse(localStorage.getItem('deepchess-auth') ?? '{}')?.state?.token ?? null; }
      catch { return null; }
    })();

    (async () => {
      try {
        const res = await fetch(`${BASE}/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            fen,
            messages: [{
              role: 'user',
              content: "Give me a short hint (2-3 sentences) for this chess puzzle. Don't reveal the move — just the key idea or pattern to look for.",
            }],
          }),
        });

        if (!res.ok || !res.body) { setText('Could not load hint.'); setDone(true); return; }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = '';

        while (true) {
          const { done: d, value } = await reader.read();
          if (d || cancelled) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split('\n');
          buf = lines.pop() ?? '';
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const raw = line.slice(6).trim();
            if (raw === '[DONE]') break;
            try {
              const { content } = JSON.parse(raw);
              if (content) setText((p) => p + content);
            } catch { /* skip */ }
          }
        }
      } catch {
        if (!cancelled) setText('Could not load hint.');
      } finally {
        if (!cancelled) setDone(true);
      }
    })();

    return () => { cancelled = true; };
  }, [fen, BASE]);

  return (
    <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-xl">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <BrainCircuit size={13} strokeWidth={1.75} className="text-amber-400" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-amber-500">Coach Hint</span>
        </div>
        <button onClick={onClose} className="text-[10px] text-zinc-600 hover:text-zinc-400 transition-colors">
          dismiss
        </button>
      </div>
      <div className="text-xs text-zinc-400 leading-relaxed">
        {text ? (
          <>
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
            {!done && <span className="inline-block w-0.5 h-3 bg-amber-400 ml-0.5 animate-pulse align-middle rounded-full" />}
          </>
        ) : (
          <div className="flex items-center gap-2 text-zinc-600">
            <Loader2 size={12} className="animate-spin" />
            Thinking…
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

export default function PuzzlesPage() {
  const [puzzle, setPuzzle] = useState<LichessPuzzle | null>(null);
  const [fetchError, setFetchError] = useState(false);

  // Board display state — these are what the board renders
  const [fen, setFen] = useState('');
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [flash, setFlash] = useState<'correct' | 'wrong' | null>(null);

  // Puzzle progress
  // playerMoveIdx: index into solution[] of the next move the player must make
  // solution[0] is always the opponent's first move (played automatically)
  // player moves are at odd indices: 1, 3, 5, …
  const [playerMoveIdx, setPlayerMoveIdx] = useState(1);
  const [phase, setPhase] = useState<PuzzlePhase>('loading');

  // Hint
  const [showHint, setShowHint] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);

  // Session
  const [session, setSession] = useState({ solved: 0, attempted: 0, streak: 0 });

  // Timer refs for cleanup
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  function clearTimers() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  useEffect(() => () => clearTimers(), []);

  // ── Load puzzle ─────────────────────────────────────────────────────────────

  const loadPuzzle = useCallback(async (type: 'daily' | 'next') => {
    clearTimers();
    setPhase('loading');
    setFetchError(false);
    setShowHint(false);
    setHintsUsed(0);
    setFlash(null);
    setLastMove(null);
    setPuzzle(null);

    try {
      const res = await fetch(`/api/puzzle?type=${type}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const p: LichessPuzzle = await res.json();
      if (!p.fen || !p.solution?.length) throw new Error('Invalid puzzle data');

      // Apply opponent's first move to get the puzzle starting position
      const startFen = applyUci(p.fen, p.solution[0]);
      const { from, to } = uciParts(p.solution[0]);

      setPuzzle(p);
      setFen(startFen);
      setLastMove([from, to]);
      setOrientation(solverColor(startFen));
      setPlayerMoveIdx(1);
      setPhase('playing');
    } catch {
      setFetchError(true);
      setPhase('loading'); // keep skeleton hidden, show error
    }
  }, []);

  useEffect(() => { loadPuzzle('daily'); }, [loadPuzzle]);

  // ── Player move handler ─────────────────────────────────────────────────────

  function handleMove(from: string, to: string) {
    if (!puzzle || phase !== 'playing') return;

    const expected = puzzle.solution[playerMoveIdx];
    if (!expected) return;

    const exp = uciParts(expected);
    const isCorrect = from === exp.from && to === exp.to;

    if (!isCorrect) {
      // Wrong: flash red, don't change board position
      setFlash('wrong');
      setPhase('wrong');
      setSession((s) => ({ ...s, attempted: s.attempted + 1, streak: 0 }));
      const t = setTimeout(() => setFlash(null), 700);
      timers.current.push(t);
      apiClient.post('/puzzles/attempt', { puzzleId: puzzle.id, solved: false, timeSecs: 0 }).catch(() => {});
      return;
    }

    // Correct: apply the player's move
    const fenAfterPlayer = applyUci(fen, expected);
    setFen(fenAfterPlayer);
    setLastMove([from, to]);
    setFlash('correct');
    const clearFlash = setTimeout(() => setFlash(null), 500);
    timers.current.push(clearFlash);

    const nextIdx = playerMoveIdx + 1;

    // Puzzle complete?
    if (nextIdx >= puzzle.solution.length) {
      setPhase('correct');
      setSession((s) => ({ solved: s.solved + 1, attempted: s.attempted + 1, streak: s.streak + 1 }));
      apiClient.post('/puzzles/attempt', { puzzleId: puzzle.id, solved: true, timeSecs: 0 }).catch(() => {});
      return;
    }

    // Opponent replies
    const opponentUci = puzzle.solution[nextIdx];
    const t = setTimeout(() => {
      const { from: oFrom, to: oTo } = uciParts(opponentUci);
      const fenAfterOpponent = applyUci(fenAfterPlayer, opponentUci);
      setFen(fenAfterOpponent);
      setLastMove([oFrom, oTo]);
      setPlayerMoveIdx(nextIdx + 1);
      setPhase('playing');
    }, 450);
    timers.current.push(t);
  }

  // ── Try again ───────────────────────────────────────────────────────────────

  function tryAgain() {
    if (!puzzle) return;
    clearTimers();
    const startFen = applyUci(puzzle.fen, puzzle.solution[0]);
    const { from, to } = uciParts(puzzle.solution[0]);
    setFen(startFen);
    setLastMove([from, to]);
    setPlayerMoveIdx(1);
    setFlash(null);
    setShowHint(false);
    setPhase('playing');
  }

  // ── Reveal solution ─────────────────────────────────────────────────────────

  function revealSolution() {
    if (!puzzle) return;
    clearTimers();
    setPhase('revealed');

    // Replay from the start position
    let cur = applyUci(puzzle.fen, puzzle.solution[0]);
    const { from: f0, to: t0 } = uciParts(puzzle.solution[0]);
    setFen(cur);
    setLastMove([f0, t0]);

    puzzle.solution.slice(1).forEach((uci, i) => {
      const delay = (i + 1) * 750;
      const t = setTimeout(() => {
        cur = applyUci(cur, uci);
        const { from, to } = uciParts(uci);
        setFen(cur);
        setLastMove([from, to]);
      }, delay);
      timers.current.push(t);
    });
  }

  // ── Derived ─────────────────────────────────────────────────────────────────

  const accuracy = session.attempted > 0
    ? Math.round((session.solved / session.attempted) * 100)
    : null;

  // Player moves are at odd indices: 1, 3, 5, …
  const totalPlayerMoves = puzzle
    ? Math.ceil((puzzle.solution.length - 1) / 2)
    : 0;

  // How many player moves completed so far
  // playerMoveIdx starts at 1 (first player move), increments by 2 after each player+opponent pair
  const completedPlayerMoves = phase === 'correct'
    ? totalPlayerMoves
    : Math.floor((playerMoveIdx - 1) / 2);

  const isLoading = phase === 'loading' && !fetchError;

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[1400px] mx-auto">

      {/* Header */}
      <div className="flex items-start justify-between mb-8 flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-0.5 h-4 bg-[#e8400c]" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Train · Tactics</span>
          </div>
          <h1 className="text-2xl font-bold text-zinc-100">Puzzles</h1>
          <p className="text-sm text-zinc-600 mt-1">Powered by Lichess · Elo-rated · Unlimited</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 px-3 py-2 bg-[#111] border border-[#1f1f1f] rounded-xl">
            <Trophy size={12} strokeWidth={1.75} className="text-[#e8400c]" />
            <span className="text-xs font-mono font-bold text-zinc-300">{session.solved}</span>
            <span className="text-[10px] text-zinc-600">solved</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 bg-[#111] border border-[#1f1f1f] rounded-xl">
            <Flame size={12} strokeWidth={1.75} className="text-[#e8400c]" />
            <span className="text-xs font-mono font-bold text-zinc-300">{session.streak}</span>
            <span className="text-[10px] text-zinc-600">streak</span>
          </div>
          {accuracy !== null && (
            <div className="flex items-center gap-2 px-3 py-2 bg-[#111] border border-[#1f1f1f] rounded-xl">
              <Target size={12} strokeWidth={1.75} className="text-[#e8400c]" />
              <span className="text-xs font-mono font-bold text-zinc-300">{accuracy}%</span>
              <span className="text-[10px] text-zinc-600">accuracy</span>
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      {fetchError ? (
        <div className="flex flex-col items-center justify-center py-32 gap-4">
          <XCircle size={40} strokeWidth={1.5} className="text-zinc-700" />
          <p className="text-zinc-500 text-sm">Could not load puzzle from Lichess.</p>
          <button
            onClick={() => loadPuzzle('daily')}
            className="h-9 px-5 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold rounded-xl transition-colors"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8 items-start">

          {/* Board column */}
          <div className="flex flex-col gap-3">
            {/* Turn / status bar */}
            <div className="flex items-center justify-between h-7">
              {isLoading ? (
                <Sk className="h-4 w-40" />
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <div className={`w-3 h-3 rounded-full border-2 shrink-0 ${
                      orientation === 'white'
                        ? 'bg-[#f0d9b5] border-zinc-400'
                        : 'bg-[#1a1a1a] border-zinc-500'
                    }`} />
                    <span className="text-xs text-zinc-400 font-medium">
                      {phase === 'playing' && `${orientation === 'white' ? 'White' : 'Black'} to move`}
                      {phase === 'correct' && '✓ Puzzle solved!'}
                      {phase === 'wrong' && 'Not the best move — try again'}
                      {phase === 'revealed' && 'Solution replay'}
                    </span>
                  </div>

                  {/* Progress dots for multi-move puzzles */}
                  {totalPlayerMoves > 1 && (
                    <div className="flex items-center gap-1.5">
                      {Array.from({ length: totalPlayerMoves }).map((_, i) => (
                        <div
                          key={i}
                          className={`w-2 h-2 rounded-full transition-all duration-300 ${
                            i < completedPlayerMoves
                              ? 'bg-emerald-500 scale-100'
                              : i === completedPlayerMoves && phase === 'playing'
                              ? 'bg-[#e8400c] animate-pulse'
                              : 'bg-[#2a2a2a]'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Board */}
            {isLoading ? (
              <Sk className="aspect-square w-full" />
            ) : (
              <PuzzleBoard
                fen={fen}
                orientation={orientation}
                lastMove={lastMove}
                flash={flash}
                onMove={handleMove}
                disabled={phase !== 'playing'}
              />
            )}

            {/* Lichess attribution */}
            {puzzle && (
              <p className="text-[10px] text-zinc-700 text-center">
                Puzzle{' '}
                <a
                  href={`https://lichess.org/training/${puzzle.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-zinc-500 transition-colors font-mono"
                >
                  #{puzzle.id}
                </a>
                {' '}· {puzzle.plays.toLocaleString()} plays · via lichess.org
              </p>
            )}
          </div>

          {/* Sidebar */}
          <div className="flex flex-col gap-4">

            {/* Puzzle info card */}
            <div className="p-4 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl">
              <SectionLabel>Puzzle Info</SectionLabel>
              {isLoading ? (
                <div className="flex flex-col gap-2">
                  <Sk className="h-8 w-24" />
                  <Sk className="h-4 w-full" />
                </div>
              ) : puzzle ? (
                <>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="text-[10px] text-zinc-600 mb-0.5">Rating</p>
                      <p className="text-2xl font-bold text-zinc-100 font-mono leading-none">{puzzle.rating}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-zinc-600 mb-0.5">Moves to find</p>
                      <p className="text-2xl font-bold text-zinc-100 font-mono leading-none">{totalPlayerMoves}</p>
                    </div>
                  </div>
                  {puzzle.themes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {puzzle.themes.map((t) => (
                        <span
                          key={t}
                          className="text-[9px] px-2 py-1 bg-[#1a1a1a] border border-[#2a2a2a] text-zinc-500 rounded-full capitalize font-medium"
                        >
                          {t.replace(/([A-Z])/g, ' $1').trim()}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              ) : null}
            </div>

            {/* Action card */}
            <div className="p-4 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl flex flex-col gap-3">
              {isLoading && (
                <>
                  <Sk className="h-4 w-48" />
                  <Sk className="h-10 w-full" />
                  <Sk className="h-9 w-full" />
                </>
              )}

              {phase === 'playing' && (
                <>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    Find the best continuation for <span className="text-zinc-300 font-medium capitalize">{orientation}</span>.
                  </p>

                  {showHint ? (
                    <HintPanel fen={fen} onClose={() => setShowHint(false)} />
                  ) : (
                    <button
                      onClick={() => { setShowHint(true); setHintsUsed((h) => h + 1); }}
                      className="h-10 flex items-center justify-center gap-2 bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/20 hover:border-amber-500/40 text-amber-400 text-xs font-semibold rounded-xl transition-all"
                    >
                      <Lightbulb size={13} strokeWidth={2} />
                      Get a hint{hintsUsed > 0 ? ` (${hintsUsed} used)` : ''}
                    </button>
                  )}

                  <button
                    onClick={revealSolution}
                    className="h-9 flex items-center justify-center gap-2 border border-[#2a2a2a] hover:border-zinc-600 text-zinc-600 hover:text-zinc-300 text-xs font-medium rounded-xl transition-all"
                  >
                    <Eye size={12} strokeWidth={1.75} />
                    Show solution
                  </button>
                </>
              )}

              {phase === 'wrong' && (
                <>
                  <div className="flex items-center gap-3 p-3 bg-red-500/5 border border-red-500/20 rounded-xl">
                    <XCircle size={18} strokeWidth={1.75} className="text-red-400 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-red-400">Not the best move</p>
                      <p className="text-[11px] text-zinc-600 mt-0.5">The position is unchanged — try again.</p>
                    </div>
                  </div>
                  <button
                    onClick={tryAgain}
                    className="h-10 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center justify-center gap-2 rounded-xl transition-colors"
                  >
                    <RotateCcw size={13} strokeWidth={2} />
                    Try again
                  </button>
                  {showHint ? (
                    <HintPanel fen={fen} onClose={() => setShowHint(false)} />
                  ) : (
                    <button
                      onClick={() => { setShowHint(true); setHintsUsed((h) => h + 1); }}
                      className="h-9 flex items-center justify-center gap-2 bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/20 text-amber-400 text-xs font-semibold rounded-xl transition-all"
                    >
                      <Lightbulb size={13} strokeWidth={2} />
                      Get a hint
                    </button>
                  )}
                  <button
                    onClick={revealSolution}
                    className="h-9 flex items-center justify-center gap-2 border border-[#2a2a2a] hover:border-zinc-600 text-zinc-600 hover:text-zinc-300 text-xs font-medium rounded-xl transition-all"
                  >
                    <Eye size={12} strokeWidth={1.75} />
                    Show solution
                  </button>
                </>
              )}

              {phase === 'correct' && (
                <>
                  <div className="flex items-center gap-3 p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-xl">
                    <CheckCircle2 size={18} strokeWidth={1.75} className="text-emerald-400 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-emerald-400">Puzzle solved!</p>
                      <p className="text-[11px] text-zinc-600 mt-0.5">
                        {hintsUsed === 0 ? 'No hints used 🔥' : `${hintsUsed} hint${hintsUsed > 1 ? 's' : ''} used`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => loadPuzzle('next')}
                    className="h-10 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center justify-center gap-2 rounded-xl transition-colors"
                  >
                    Next puzzle <ChevronRight size={13} strokeWidth={2} />
                  </button>
                </>
              )}

              {phase === 'revealed' && (
                <>
                  <div className="p-3 bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl">
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5">Solution</p>
                    <p className="text-xs font-mono text-zinc-400 leading-relaxed">
                      {puzzle?.solution.slice(1).join('  →  ')}
                    </p>
                  </div>
                  <button
                    onClick={() => loadPuzzle('next')}
                    className="h-10 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center justify-center gap-2 rounded-xl transition-colors"
                  >
                    Next puzzle <ChevronRight size={13} strokeWidth={2} />
                  </button>
                </>
              )}
            </div>

            {/* Skip */}
            {(phase === 'playing' || phase === 'wrong') && (
              <button
                onClick={() => loadPuzzle('next')}
                className="h-9 border border-[#1f1f1f] hover:border-zinc-600 text-zinc-700 hover:text-zinc-400 text-xs font-medium flex items-center justify-center gap-2 rounded-xl transition-all"
              >
                Skip puzzle <ChevronRight size={12} strokeWidth={2} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
