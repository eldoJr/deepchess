'use client';

import { useState, useCallback, useRef, useEffect, useMemo, memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Chess, type Square } from 'chess.js';
import { usePieceAnimation } from '@/hooks/usePieceAnimation';

// ─── Constants ────────────────────────────────────────────────────────────────

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const LIGHT_SQ = '#f0d9b5';
const DARK_SQ = '#b58863';

const ANNOTATION_COLORS: Record<string, string> = {
  none: '#15781b',
  shift: '#15781b',
  ctrl: '#882020',
  alt: '#003088',
  'shift+ctrl': '#e6a817',
  'shift+alt': '#e06000',
  'ctrl+alt': '#6b0fa8',
};

const MOVE_COLORS: Record<string, string> = {
  normal: 'rgba(0,0,0,0.18)',
  capture: 'rgba(180,30,30,0.55)',
  check: 'rgba(220,50,50,0.75)',
  checkmate: 'rgba(220,0,0,0.85)',
  castle: 'rgba(0,80,200,0.45)',
  enpassant: 'rgba(180,100,0,0.50)',
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface Arrow { from: Square; to: Square; color: string }
interface Highlight { square: Square; color: string }

interface LegalMove {
  from: Square; to: Square; san: string;
  flags: string; promotion?: string;
}

type MoveKind = 'normal' | 'capture' | 'check' | 'checkmate' | 'castle' | 'enpassant';

export interface Props {
  fen: string;
  playerColor: 'white' | 'black';
  lastMove: [string, string] | null;
  isInteractive: boolean;
  inCheck?: boolean;
  kingSquare?: string | null;
  onMove: (move: string) => void;
  onDragStart?: () => void;
  boardSize?: number;
}

// ─── Piece Identity ───────────────────────────────────────────────────────────
// A simple identity tracker: each piece gets an ID at game start based on its
// starting square. When a piece moves, its ID follows it to the new square.
// This allows Framer Motion to animate position changes instead of remounting.

interface TrackedPiece {
  id: string;
  piece: string; // e.g. "wK", "bP"
  square: string;
}

class SimpleTracker {
  private map = new Map<string, string>(); // square → id
  private counter = 0;

  reset(pieceMap: Record<string, string>) {
    this.map.clear();
    this.counter = 0;
    for (const sq of Object.keys(pieceMap)) {
      this.map.set(sq, `p${this.counter++}`);
    }
  }

  update(prevMap: Record<string, string>, nextMap: Record<string, string>) {
    // Find what squares lost pieces and what squares gained pieces
    const lost: Array<{ sq: string; piece: string; id: string }> = [];
    const gained: Array<{ sq: string; piece: string }> = [];

    for (const [sq, piece] of Object.entries(prevMap)) {
      if (nextMap[sq] !== piece) {
        const id = this.map.get(sq);
        if (id) lost.push({ sq, piece, id });
        this.map.delete(sq);
      }
    }
    for (const [sq, piece] of Object.entries(nextMap)) {
      if (prevMap[sq] !== piece) {
        gained.push({ sq, piece });
      }
    }

    // Match gained squares to lost squares (same piece type = moved)
    for (const g of gained) {
      const matchIdx = lost.findIndex((l) => l.piece === g.piece);
      if (matchIdx >= 0) {
        // Piece moved from lost[matchIdx].sq to g.sq — keep its ID
        this.map.set(g.sq, lost[matchIdx].id);
        lost.splice(matchIdx, 1);
      } else {
        // New piece (promotion result) — assign fresh ID
        this.map.set(g.sq, `p${this.counter++}`);
      }
    }
    // Lost pieces with no match were captured — their IDs are dropped
  }

  getAll(pieceMap: Record<string, string>): TrackedPiece[] {
    const result: TrackedPiece[] = [];
    for (const [sq, piece] of Object.entries(pieceMap)) {
      const id = this.map.get(sq) ?? `fallback-${sq}`;
      result.push({ id, piece, square: sq });
    }
    return result;
  }
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function isLight(file: string, rank: string) {
  return ((['a', 'c', 'e', 'g'].includes(file) ? 0 : 1) + (parseInt(rank) % 2)) % 2 === 0;
}

function squareCenter(sq: string, files: readonly string[], ranks: readonly string[], sqSize: number) {
  const fi = files.indexOf(sq[0]);
  const ri = ranks.indexOf(sq[1]);
  return { x: fi * sqSize + sqSize / 2, y: ri * sqSize + sqSize / 2 };
}

function getModifierKey(e: React.MouseEvent | MouseEvent): string {
  const parts: string[] = [];
  if (e.shiftKey) parts.push('shift');
  if (e.ctrlKey) parts.push('ctrl');
  if (e.altKey) parts.push('alt');
  return parts.join('+') || 'none';
}

function getMoveKind(chess: Chess, move: LegalMove): MoveKind {
  const flags = move.flags;
  if (flags.includes('k') || flags.includes('q')) return 'castle';
  if (flags.includes('e')) return 'enpassant';
  const clone = new Chess(chess.fen());
  const result = clone.move({ from: move.from, to: move.to, promotion: 'q' });
  if (!result) return 'normal';
  if (clone.isCheckmate()) return 'checkmate';
  if (clone.isCheck()) return 'check';
  if (flags.includes('c')) return 'capture';
  return 'normal';
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return reduced;
}

// ─── SVG Overlay (annotations) ───────────────────────────────────────────────

const SvgOverlay = memo(function SvgOverlay({
  arrows, highlights, draftArrow, files, ranks, sqSize, boardSize,
}: {
  arrows: Arrow[]; highlights: Highlight[];
  draftArrow: { from: Square; to: Square; color: string } | null;
  files: readonly string[]; ranks: readonly string[];
  sqSize: number; boardSize: number;
}) {
  const allArrows = draftArrow ? [...arrows, draftArrow] : arrows;

  function arrowPath(from: Square, to: Square) {
    const s = squareCenter(from, files, ranks, sqSize);
    const e = squareCenter(to, files, ranks, sqSize);
    const dx = e.x - s.x, dy = e.y - s.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    const ux = dx / len, uy = dy / len;
    const headLen = sqSize * 0.38;
    const shorten = sqSize * 0.12;
    const ex = e.x - ux * shorten, ey = e.y - uy * shorten;
    const hx = ex - ux * headLen, hy = ey - uy * headLen;
    const px = -uy * headLen * 0.42, py = ux * headLen * 0.42;
    return {
      shaft: `M ${s.x} ${s.y} L ${hx} ${hy}`,
      head: `M ${hx + px} ${hy + py} L ${ex} ${ey} L ${hx - px} ${hy - py}`,
    };
  }

  return (
    <svg className="absolute inset-0 pointer-events-none" width={boardSize} height={boardSize} style={{ zIndex: 20 }}>
      {highlights.map((h) => {
        const fi = files.indexOf(h.square[0]);
        const ri = ranks.indexOf(h.square[1]);
        return (
          <rect key={`hl-${h.square}`} x={fi * sqSize} y={ri * sqSize}
            width={sqSize} height={sqSize} fill={h.color} fillOpacity={0.55} />
        );
      })}
      {allArrows.map((a, i) => {
        const { shaft, head } = arrowPath(a.from, a.to);
        const isDraft = draftArrow && i === allArrows.length - 1;
        return (
          <g key={`arrow-${i}`} opacity={isDraft ? 0.6 : 0.82}>
            <path d={shaft} stroke={a.color} strokeWidth={sqSize * 0.14} strokeLinecap="round" fill="none" />
            <path d={head} stroke={a.color} strokeWidth={sqSize * 0.06} strokeLinejoin="round" fill={a.color} />
          </g>
        );
      })}
    </svg>
  );
});

// ─── Main Component ───────────────────────────────────────────────────────────

export function LiveBoard({
  fen, playerColor, lastMove, isInteractive, inCheck, kingSquare,
  onMove, onDragStart, boardSize: boardSizeProp,
}: Props) {
  const BOARD_SIZE = boardSizeProp ?? 480;
  const SQ = BOARD_SIZE / 8;
  const reducedMotion = useReducedMotion();
  const flipped = playerColor === 'black';

  const animation = usePieceAnimation({ boardSize: BOARD_SIZE, flipped, reducedMotion });

  // ── State ─────────────────────────────────────────────────────────────────
  const [selected, setSelected] = useState<Square | null>(null);
  const [legalMoves, setLegalMoves] = useState<LegalMove[]>([]);
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [draftArrow, setDraftArrow] = useState<{ from: Square; to: Square; color: string } | null>(null);

  const dragOrigin = useRef<Square | null>(null);
  const dragColor = useRef<string>('');
  const isDragging = useRef(false);
  const boardRef = useRef<HTMLDivElement>(null);

  // Piece identity tracker (mutable, persists across renders)
  const trackerRef = useRef(new SimpleTracker());
  const prevPieceMapRef = useRef<Record<string, string>>({});
  const initializedRef = useRef(false);

  const ranks = flipped ? ([...RANKS].reverse() as unknown as typeof RANKS) : RANKS;
  const files = flipped ? ([...FILES].reverse() as unknown as typeof FILES) : FILES;

  // ── Chess state ───────────────────────────────────────────────────────────
  const chess = useMemo(() => {
    const c = new Chess();
    try { c.load(fen); } catch { /* fallback */ }
    return c;
  }, [fen]);

  const pieceMap = useMemo(() => {
    const map: Record<string, string> = {};
    chess.board().forEach((row, ri) =>
      row.forEach((sq, fi) => {
        if (!sq) return;
        map[`${FILES[fi]}${RANKS[ri]}`] = `${sq.color}${sq.type.toUpperCase()}`;
      })
    );
    return map;
  }, [chess]);

  // ── Tracked pieces (stable IDs for animation) ────────────────────────────
  const trackedPieces = useMemo((): TrackedPiece[] => {
    const tracker = trackerRef.current;
    const prevMap = prevPieceMapRef.current;

    if (!initializedRef.current) {
      tracker.reset(pieceMap);
      initializedRef.current = true;
    } else {
      tracker.update(prevMap, pieceMap);
    }

    prevPieceMapRef.current = { ...pieceMap };
    return tracker.getAll(pieceMap);
  }, [pieceMap]);

  // ── Expose no-op animateMove for BotGameBoard compatibility ───────────────
  useEffect(() => {
    if (boardRef.current) {
      (boardRef.current as any).__animateMove = () => {};
    }
  });

  // ── Keyboard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setArrows([]); setHighlights([]); setSelected(null); setLegalMoves([]);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ── Square from pointer position ──────────────────────────────────────────
  function squareFromPoint(clientX: number, clientY: number): Square | null {
    const board = boardRef.current;
    if (!board) return null;
    const rect = board.getBoundingClientRect();
    const fi = Math.floor((clientX - rect.left) / SQ);
    const ri = Math.floor((clientY - rect.top) / SQ);
    if (fi < 0 || fi > 7 || ri < 0 || ri > 7) return null;
    return `${files[fi]}${ranks[ri]}` as Square;
  }

  // ── Click to move ─────────────────────────────────────────────────────────
  const handleSquareClick = useCallback((square: Square) => {
    if (!isInteractive) return;

    if (selected) {
      const move = legalMoves.find((m) => m.to === square);
      if (move) {
        const isPromotion = move.flags.includes('p');
        onMove(isPromotion ? `${move.from}${move.to}q` : `${move.from}${move.to}`);
        setSelected(null); setLegalMoves([]);
        return;
      }
      const piece = pieceMap[square];
      const own = playerColor === 'white' ? 'w' : 'b';
      if (piece?.startsWith(own)) {
        setSelected(square);
        setLegalMoves(chess.moves({ square, verbose: true }) as LegalMove[]);
        return;
      }
      setSelected(null); setLegalMoves([]);
      return;
    }

    const piece = pieceMap[square];
    const own = playerColor === 'white' ? 'w' : 'b';
    if (!piece || !piece.startsWith(own)) return;
    setSelected(square);
    setLegalMoves(chess.moves({ square, verbose: true }) as LegalMove[]);
  }, [isInteractive, selected, legalMoves, pieceMap, playerColor, chess, onMove]);

  // ── Drag to move ──────────────────────────────────────────────────────────
  const onPointerDown = useCallback((e: React.PointerEvent, square: Square) => {
    if (e.button !== 0 || !isInteractive) return;
    const piece = pieceMap[square];
    const own = playerColor === 'white' ? 'w' : 'b';
    if (!piece?.startsWith(own)) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    dragOrigin.current = square;
    isDragging.current = false;
    onDragStart?.();
    setSelected(square);
    setLegalMoves(chess.moves({ square, verbose: true }) as LegalMove[]);
  }, [isInteractive, pieceMap, playerColor, chess, onDragStart]);

  const onPointerUp = useCallback((e: React.PointerEvent, square: Square) => {
    if (e.button !== 0 || !dragOrigin.current) return;
    const origin = dragOrigin.current;
    dragOrigin.current = null;
    if (origin === square) return;
    const move = legalMoves.find((m) => m.from === origin && m.to === square);
    if (move) {
      const isPromotion = move.flags.includes('p');
      onMove(isPromotion ? `${move.from}${move.to}q` : `${move.from}${move.to}`);
      setSelected(null); setLegalMoves([]);
    }
  }, [legalMoves, onMove]);

  // ── Right-click annotations ───────────────────────────────────────────────
  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 2) return;
    e.preventDefault();
    const sq = squareFromPoint(e.clientX, e.clientY);
    if (!sq) return;
    dragOrigin.current = sq;
    dragColor.current = ANNOTATION_COLORS[getModifierKey(e)];
    isDragging.current = false;
  }, []);

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragOrigin.current) return;
    const sq = squareFromPoint(e.clientX, e.clientY);
    if (!sq || sq === dragOrigin.current) { setDraftArrow(null); return; }
    isDragging.current = true;
    setDraftArrow({ from: dragOrigin.current, to: sq, color: dragColor.current });
  }, []);

  const onMouseUp = useCallback((e: React.MouseEvent) => {
    if (e.button !== 2 || !dragOrigin.current) return;
    e.preventDefault();
    const sq = squareFromPoint(e.clientX, e.clientY);
    const origin = dragOrigin.current;
    const color = dragColor.current;
    dragOrigin.current = null;
    setDraftArrow(null);
    if (!sq) { isDragging.current = false; return; }
    if (isDragging.current && sq !== origin) {
      setArrows((prev) => {
        const exists = prev.findIndex((a) => a.from === origin && a.to === sq);
        return exists >= 0 ? prev.filter((_, i) => i !== exists) : [...prev, { from: origin, to: sq, color }];
      });
    } else {
      setHighlights((prev) => {
        const exists = prev.findIndex((h) => h.square === origin);
        return exists >= 0 ? prev.filter((_, i) => i !== exists) : [...prev, { square: origin, color }];
      });
    }
    isDragging.current = false;
  }, []);

  const onContextMenu = useCallback((e: React.MouseEvent) => { e.preventDefault(); }, []);
  const onDoubleClick = useCallback(() => { setArrows([]); setHighlights([]); }, []);

  // ── Legal move kinds (for dot colors) ─────────────────────────────────────
  const legalMoveKinds = useMemo(() => {
    const map: Record<string, MoveKind> = {};
    legalMoves.forEach((m) => { map[m.to] = getMoveKind(chess, m); });
    return map;
  }, [legalMoves, chess]);

  // ── Animation transition ──────────────────────────────────────────────────
  const moveTransition = reducedMotion
    ? { duration: 0 }
    : { type: 'tween' as const, duration: 0.28, ease: [0.4, 0, 0.2, 1] as [number, number, number, number] };

  const exitTransition = reducedMotion
    ? { duration: 0 }
    : { duration: 0.2, ease: [0.4, 0, 1, 1] as [number, number, number, number] };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div
      ref={boardRef}
      className="relative border border-[#1f1f1f] overflow-hidden select-none"
      style={{ width: BOARD_SIZE, height: BOARD_SIZE }}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onContextMenu={onContextMenu}
      onDoubleClick={onDoubleClick}
    >
      {/* Board squares */}
      <div className="grid grid-cols-8 w-full h-full">
        {ranks.map((rank, ri) =>
          files.map((file, fi) => {
            const square = `${file}${rank}` as Square;
            const light = isLight(file, rank);
            const isSel = selected === square;
            const isLast = lastMove && (lastMove[0] === square || lastMove[1] === square);
            const isKingCheck = inCheck && kingSquare === square;

            let bg = light ? LIGHT_SQ : DARK_SQ;
            if (isLast) bg = light ? '#cdd16f' : '#aaa23a';
            if (isSel) bg = '#f6f669';

            return (
              <div
                key={square}
                onClick={() => handleSquareClick(square)}
                onPointerDown={(e) => onPointerDown(e, square)}
                onPointerUp={(e) => onPointerUp(e, square)}
                className="relative flex items-center justify-center transition-colors duration-200"
                style={{ width: SQ, height: SQ, background: bg, cursor: isInteractive ? 'pointer' : 'default' }}
              >
                {isKingCheck && (
                  <div className="absolute inset-0 king-flash" style={{ zIndex: 2,
                    background: 'radial-gradient(ellipse at center, rgba(255,0,0,0.7) 0%, rgba(220,0,0,0.3) 60%, transparent 100%)'
                  }} />
                )}
                {fi === 0 && (
                  <span className="absolute top-0.5 left-0.5 text-[9px] font-mono font-bold leading-none select-none"
                    style={{ color: light ? DARK_SQ : LIGHT_SQ, zIndex: 5 }}>{rank}</span>
                )}
                {ri === 7 && (
                  <span className="absolute bottom-0.5 right-1 text-[9px] font-mono font-bold leading-none select-none"
                    style={{ color: light ? DARK_SQ : LIGHT_SQ, zIndex: 5 }}>{file}</span>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Legal move dots */}
      <AnimatePresence>
        {Object.entries(legalMoveKinds).map(([square, kind]) => {
          const pos = animation.getPosition(square);
          const color = MOVE_COLORS[kind] ?? MOVE_COLORS.normal;
          const hasPiece = !!pieceMap[square];
          return (
            <motion.div
              key={`dot-${square}`}
              className="absolute pointer-events-none"
              style={{ left: pos.x, top: pos.y, width: SQ, height: SQ, zIndex: 10 }}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
            >
              {hasPiece ? (
                <div className="absolute inset-0"
                  style={{ boxShadow: `inset 0 0 0 ${SQ * 0.1}px ${color}` }} />
              ) : (
                <div className="absolute"
                  style={{ width: SQ * 0.3, height: SQ * 0.3, borderRadius: '50%',
                    background: color, top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }} />
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* Animated pieces */}
      <AnimatePresence>
        {trackedPieces.map((tp) => {
          const pos = animation.getPosition(tp.square);
          const pieceSize = SQ * 0.88;
          const offset = (SQ - pieceSize) / 2;
          const isSelectedPiece = selected === tp.square;

          return (
            <motion.div
              key={tp.id}
              className="absolute pointer-events-none select-none"
              style={{ left: 0, top: 0, width: pieceSize, height: pieceSize, zIndex: isSelectedPiece ? 40 : 15 }}
              initial={{ opacity: 0 }}
              animate={{
                x: pos.x + offset,
                y: pos.y + offset,
                scale: isSelectedPiece ? 1.08 : 1,
                opacity: 1,
              }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={moveTransition}
            >
              <img
                src={`/pieces/${tp.piece}.svg`}
                alt={tp.piece}
                draggable={false}
                width={pieceSize}
                height={pieceSize}
                className="w-full h-full"
                style={{
                  filter: tp.piece.startsWith('w')
                    ? 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))'
                    : 'drop-shadow(0 1px 2px rgba(0,0,0,0.8))',
                }}
              />
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* SVG annotation overlay */}
      <SvgOverlay
        arrows={arrows}
        highlights={highlights}
        draftArrow={draftArrow}
        files={files}
        ranks={ranks}
        sqSize={SQ}
        boardSize={BOARD_SIZE}
      />
    </div>
  );
}
