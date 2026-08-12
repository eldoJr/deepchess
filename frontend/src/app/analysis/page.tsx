'use client';

import { Suspense } from 'react';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { Chess } from 'chess.js';
import { PuzzleBoard } from '@/components/board/PuzzleBoard';
import { EvalBar } from '@/components/analysis/EvalBar';
import { MoveList, type MoveEntry } from '@/components/analysis/MoveList';
import { AnalysisPanel } from '@/components/analysis/AnalysisPanel';
import { ChatPanel } from '@/components/chat/ChatPanel';
import { useStockfish } from '@/hooks/useStockfish';
import { apiClient } from '@/lib/api/client';
import { RotateCcw, Upload } from 'lucide-react';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

// ── helpers ───────────────────────────────────────────────────────────────────

function pgnToMoves(pgn: string): MoveEntry[] {
  try {
    const chess = new Chess();
    chess.loadPgn(pgn);
    return chess.history({ verbose: true }).map((m: any) => ({
      san: m.san,
      fen: m.after,
      from: m.from,
      to: m.to,
    }));
  } catch { return []; }
}

function fenAtCursor(moves: MoveEntry[], cursor: number): string {
  if (cursor < 0 || moves.length === 0) return START_FEN;
  return moves[cursor]?.fen ?? START_FEN;
}

function lastMoveAtCursor(moves: MoveEntry[], cursor: number): [string, string] | null {
  if (cursor < 0 || !moves[cursor]) return null;
  return [moves[cursor].from, moves[cursor].to];
}

// ── page ──────────────────────────────────────────────────────────────────────

function AnalysisPageInner() {
  const searchParams = useSearchParams();
  const gameId = searchParams.get('game') ?? searchParams.get('gameId');

  // Game / position state
  const [moves, setMoves]       = useState<MoveEntry[]>([]);
  const [cursor, setCursor]     = useState(-1);
  const [opening, setOpening]   = useState<string | null>(null);
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [loadingGame, setLoadingGame] = useState(false);

  // Free-play mode (no game loaded)
  const [freeChess]  = useState(() => new Chess());
  const [freeMoves, setFreeMoves] = useState<MoveEntry[]>([]);
  const [freeCursor, setFreeCursor] = useState(-1);
  const isFreeMode = moves.length === 0 && freeMoves.length === 0 && !loadingGame;

  // Engine
  const { ready, analyzing, result, lines, analyze, stop } = useStockfish();
  const [depth, setDepth] = useState(18);
  const [autoAnalyze, setAutoAnalyze] = useState(false);
  const analyzeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Active state (game mode vs free mode)
  const activeMoves  = moves.length > 0 ? moves  : freeMoves;
  const activeCursor = moves.length > 0 ? cursor : freeCursor;
  const setActiveCursor = moves.length > 0 ? setCursor : setFreeCursor;

  const currentFen      = fenAtCursor(activeMoves, activeCursor);
  const currentLastMove = lastMoveAtCursor(activeMoves, activeCursor);

  // ── Load game from URL param ──────────────────────────────────────────────

  useEffect(() => {
    if (!gameId) return;
    setLoadingGame(true);
    apiClient.get<{ pgn: string; opening?: string; white?: string; black?: string }>(`/games/${gameId}`)
      .then((g) => {
        const parsed = pgnToMoves(g.pgn);
        setMoves(parsed);
        setCursor(parsed.length - 1);
        setOpening(g.opening ?? null);
      })
      .catch(() => {})
      .finally(() => setLoadingGame(false));
  }, [gameId]);

  // ── Auto-analyze on cursor change ─────────────────────────────────────────

  useEffect(() => {
    if (!autoAnalyze || !ready) return;
    if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current);
    analyzeTimerRef.current = setTimeout(() => analyze(currentFen, depth), 300);
    return () => { if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current); };
  }, [currentFen, autoAnalyze, ready, depth, analyze]);

  // ── Keyboard navigation ───────────────────────────────────────────────────

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft')  setActiveCursor((c) => Math.max(-1, c - 1));
      if (e.key === 'ArrowRight') setActiveCursor((c) => Math.min(activeMoves.length - 1, c + 1));
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeMoves.length, setActiveCursor]);

  // ── Free-play board move ──────────────────────────────────────────────────

  function handleFreeMove(from: string, to: string) {
    // Only allow moves at the end of the line
    if (freeCursor !== freeMoves.length - 1 && freeMoves.length > 0) return;
    try {
      const chess = new Chess(currentFen);
      const result = chess.move({ from: from as any, to: to as any, promotion: 'q' });
      if (!result) return;
      const newEntry: MoveEntry = { san: result.san, fen: result.after, from, to };
      setFreeMoves((p) => [...p, newEntry]);
      setFreeCursor(freeMoves.length); // new last index
    } catch { /* illegal */ }
  }

  // ── Toggle engine ─────────────────────────────────────────────────────────

  function toggleEngine() {
    if (analyzing) {
      stop();
      setAutoAnalyze(false);
    } else {
      setAutoAnalyze(true);
      analyze(currentFen, depth);
    }
  }

  // ── Reset free board ──────────────────────────────────────────────────────

  function resetFree() {
    setFreeMoves([]);
    setFreeCursor(-1);
    stop();
    setAutoAnalyze(false);
  }

  // ── Render ────────────────────────────────────────────────────────────────

  const boardDisabled = moves.length > 0;

  return (
    <div className="flex overflow-hidden bg-[#0a0a0a]" style={{ height: '100vh' }}>

      {/* ── Left: move list ── */}
      <aside className="w-52 border-r border-[#1f1f1f] flex flex-col bg-[#0d0d0d] shrink-0">
        <div className="px-4 h-10 flex items-center justify-between border-b border-[#1f1f1f] shrink-0">
          <span className="text-[10px] font-semibold tracking-widest uppercase text-zinc-600">Moves</span>
          {activeMoves.length > 0 && (
            <button onClick={resetFree} title="Reset board"
              className="text-zinc-700 hover:text-zinc-400 transition-colors">
              <RotateCcw size={11} strokeWidth={1.75} />
            </button>
          )}
        </div>
        {loadingGame ? (
          <div className="flex-1 flex items-center justify-center">
            <span className="text-[11px] text-zinc-700">Loading…</span>
          </div>
        ) : (
          <MoveList
            moves={activeMoves}
            cursor={activeCursor}
            opening={opening}
            onGoto={setActiveCursor}
          />
        )}
      </aside>

      {/* ── Center: board ── */}
      <main className="flex-1 flex items-center justify-center bg-[#0a0a0a] p-6 gap-4 overflow-hidden min-w-0">
        <EvalBar
          eval_={result?.eval ?? 0}
          mate={result?.mate ?? null}
          height={480}
        />

        <div className="flex flex-col gap-0 shrink-0">
          {/* Black player bar */}
          <div className="h-9 flex items-center gap-2 px-3 bg-[#0d0d0d] border border-[#1f1f1f] border-b-0 rounded-t-lg">
            <div className="w-4 h-4 rounded-sm bg-[#1a1a1a] border border-zinc-600 flex items-center justify-center shrink-0">
              <span className="text-[9px] text-zinc-300">♟</span>
            </div>
            <span className="text-xs font-medium text-zinc-400">Black</span>
          </div>

          <div style={{ width: 480, height: 480 }}>
            <PuzzleBoard
              fen={currentFen}
              orientation={orientation}
              lastMove={currentLastMove}
              flash={null}
              onMove={handleFreeMove}
              disabled={boardDisabled}
            />
          </div>

          {/* White player bar */}
          <div className="h-9 flex items-center gap-2 px-3 bg-[#0d0d0d] border border-[#1f1f1f] border-t-0 rounded-b-lg">
            <div className="w-4 h-4 rounded-sm bg-zinc-100 border border-zinc-300 flex items-center justify-center shrink-0">
              <span className="text-[9px] text-zinc-800">♙</span>
            </div>
            <span className="text-xs font-medium text-zinc-400">White</span>
            <button
              onClick={() => setOrientation((o) => o === 'white' ? 'black' : 'white')}
              title="Flip board"
              className="ml-auto text-zinc-700 hover:text-zinc-400 transition-colors"
            >
              <RotateCcw size={11} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </main>

      {/* ── Right: engine + chat ── */}
      <aside className="w-72 border-l border-[#1f1f1f] flex flex-col bg-[#0d0d0d] shrink-0 overflow-hidden">
        <AnalysisPanel
          result={result}
          lines={lines}
          analyzing={analyzing}
          depth={depth}
          onDepthChange={(d) => { setDepth(d); if (autoAnalyze) analyze(currentFen, d); }}
          onToggle={toggleEngine}
        />
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <ChatPanel fen={currentFen} />
        </div>
      </aside>
    </div>
  );
}

export default function AnalysisPage() {
  return (
    <Suspense fallback={<div className="flex-1 flex items-center justify-center bg-[#0a0a0a] h-screen"><span className="text-zinc-700 text-sm">Loading…</span></div>}>
      <AnalysisPageInner />
    </Suspense>
  );
}
