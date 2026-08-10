'use client';

import { useState, useCallback, useRef, useEffect, useMemo, memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Chess, type Square } from 'chess.js';
import { usePieceAnimation } from '@/hooks/usePieceAnimation';

// ─── Constants ────────────────────────────────────────────────────────────────

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

// Modern refined board palette
const LIGHT_SQ = '#ecd8b8';
const DARK_SQ  = '#ae8a68';
const LIGHT_SQ_SELECTED = '#f7ec6a';
const DARK_SQ_SELECTED  = '#dbcc34';
const LIGHT_SQ_LAST = '#ced26b';
const DARK_SQ_LAST  = '#a9a838';
const LIGHT_SQ_HOVER = '#e8d0a8';
const DARK_SQ_HOVER  = '#a5805e';

// Chess.com-style arrow colors keyed by modifier
const ARROW_COLORS: Record<string, string> = {
  none:        '#f6a623',
  shift:       '#15781b',
  ctrl:        '#882020',
  alt:         '#003088',
  'shift+ctrl':'#e6a817',
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface Arrow     { from: Square; to: Square; color: string }
interface Highlight { square: Square; color: string }
interface LegalMove { from: Square; to: Square; san: string; flags: string }
type MoveKind = 'normal' | 'capture' | 'castle' | 'enpassant';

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

// ─── Piece identity tracker ───────────────────────────────────────────────────

interface TrackedPiece { id: string; piece: string; square: string }

class SimpleTracker {
  private map = new Map<string, string>();
  private counter = 0;

  reset(pieceMap: Record<string, string>) {
    this.map.clear(); this.counter = 0;
    for (const sq of Object.keys(pieceMap)) this.map.set(sq, `p${this.counter++}`);
  }

  update(prev: Record<string, string>, next: Record<string, string>) {
    const lost: Array<{ sq: string; piece: string; id: string }> = [];
    const gained: Array<{ sq: string; piece: string }> = [];
    for (const [sq, piece] of Object.entries(prev)) {
      if (next[sq] !== piece) {
        const id = this.map.get(sq);
        if (id) lost.push({ sq, piece, id });
        this.map.delete(sq);
      }
    }
    for (const [sq, piece] of Object.entries(next)) {
      if (prev[sq] !== piece) gained.push({ sq, piece });
    }
    for (const g of gained) {
      const idx = lost.findIndex((l) => l.piece === g.piece);
      if (idx >= 0) { this.map.set(g.sq, lost[idx].id); lost.splice(idx, 1); }
      else this.map.set(g.sq, `p${this.counter++}`);
    }
  }

  getAll(pieceMap: Record<string, string>): TrackedPiece[] {
    return Object.entries(pieceMap).map(([sq, piece]) => ({
      id: this.map.get(sq) ?? `fb-${sq}`, piece, square: sq,
    }));
  }
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function isLight(file: string, rank: string) {
  return ((['a', 'c', 'e', 'g'].includes(file) ? 0 : 1) + (parseInt(rank) % 2)) % 2 === 0;
}

function squareCenter(sq: string, files: readonly string[], ranks: readonly string[], sz: number) {
  return { x: files.indexOf(sq[0]) * sz + sz / 2, y: ranks.indexOf(sq[1]) * sz + sz / 2 };
}

function getModifier(e: React.MouseEvent | MouseEvent) {
  const p: string[] = [];
  if (e.shiftKey) p.push('shift');
  if (e.ctrlKey)  p.push('ctrl');
  if (e.altKey)   p.push('alt');
  return p.join('+') || 'none';
}

function getMoveKind(move: LegalMove): MoveKind {
  if (move.flags.includes('k') || move.flags.includes('q')) return 'castle';
  if (move.flags.includes('e')) return 'enpassant';
  if (move.flags.includes('c')) return 'capture';
  return 'normal';
}

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setR(mq.matches);
    const h = (e: MediaQueryListEvent) => setR(e.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);
  return r;
}

// ─── SVG Overlay ─────────────────────────────────────────────────────────────

const SvgOverlay = memo(function SvgOverlay({
  arrows, highlights, draftArrow, files, ranks, sqSize, boardSize,
}: {
  arrows: Arrow[]; highlights: Highlight[];
  draftArrow: Arrow | null;
  files: readonly string[]; ranks: readonly string[];
  sqSize: number; boardSize: number;
}) {
  const all = draftArrow ? [...arrows, draftArrow] : arrows;

  function arrowPath(from: Square, to: Square) {
    const s = squareCenter(from, files, ranks, sqSize);
    const e = squareCenter(to,   files, ranks, sqSize);
    const dx = e.x - s.x, dy = e.y - s.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    const ux = dx / len, uy = dy / len;
    const W  = sqSize * 0.15;
    const HL = sqSize * 0.40;
    const HW = sqSize * 0.27;
    const tip = { x: e.x - ux * sqSize * 0.08, y: e.y - uy * sqSize * 0.08 };
    const base = { x: tip.x - ux * HL, y: tip.y - uy * HL };
    const px = -uy, py = ux;
    const s1 = { x: s.x + px * W, y: s.y + py * W };
    const s2 = { x: s.x - px * W, y: s.y - py * W };
    const b1 = { x: base.x + px * W, y: base.y + py * W };
    const b2 = { x: base.x - px * W, y: base.y - py * W };
    const shaft = `M ${s1.x} ${s1.y} L ${b1.x} ${b1.y} L ${b2.x} ${b2.y} L ${s2.x} ${s2.y} Z`;
    const head  = `M ${tip.x} ${tip.y} L ${base.x + px * HW} ${base.y + py * HW} L ${base.x - px * HW} ${base.y - py * HW} Z`;
    return { shaft, head };
  }

  return (
    <svg className="absolute inset-0 pointer-events-none" width={boardSize} height={boardSize} style={{ zIndex: 25 }}>
      <defs>
        <filter id="arrow-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1" stdDeviation="2" floodOpacity="0.4" />
        </filter>
      </defs>

      {highlights.map((h) => {
        const fi = files.indexOf(h.square[0]);
        const ri = ranks.indexOf(h.square[1]);
        return (
          <rect key={`hl-${h.square}`}
            x={fi * sqSize} y={ri * sqSize} width={sqSize} height={sqSize}
            fill={h.color} fillOpacity={0.45} />
        );
      })}

      {all.map((a, i) => {
        if (a.from === a.to) return null;
        const { shaft, head } = arrowPath(a.from, a.to);
        const isDraft = draftArrow && i === all.length - 1;
        return (
          <g key={`arrow-${i}`} opacity={isDraft ? 0.5 : 0.85} filter="url(#arrow-shadow)">
            <path d={shaft} fill={a.color} />
            <path d={head}  fill={a.color} />
          </g>
        );
      })}
    </svg>
  );
});

// ─── Drag ghost ───────────────────────────────────────────────────────────────

const DragGhost = memo(function DragGhost({
  piece, x, y, size,
}: { piece: string; x: number; y: number; size: number }) {
  return (
    <div
      className="fixed pointer-events-none select-none"
      style={{
        left: x - size / 2, top: y - size / 2,
        width: size, height: size,
        zIndex: 9999,
        transform: 'scale(1.15)',
        transformOrigin: 'center',
        filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.5)) drop-shadow(0 2px 4px rgba(0,0,0,0.3))',
        transition: 'transform 0.08s ease-out',
      }}
    >
      <img src={`/pieces/${piece}.svg`} alt={piece} draggable={false} className="w-full h-full" />
    </div>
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

  // ── State ──────────────────────────────────────────────────────────────────
  const [selected,   setSelected]   = useState<Square | null>(null);
  const [legalMoves, setLegalMoves] = useState<LegalMove[]>([]);
  const [arrows,     setArrows]     = useState<Arrow[]>([]);
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [draftArrow, setDraftArrow] = useState<Arrow | null>(null);
  const [hoverSq,    setHoverSq]    = useState<Square | null>(null);

  // Drag state
  const [dragPiece,  setDragPiece]  = useState<string | null>(null);
  const [dragPos,    setDragPos]    = useState({ x: 0, y: 0 });
  const dragOriginSq  = useRef<Square | null>(null);
  const dragOriginRef = useRef<Square | null>(null);
  const dragColorRef  = useRef<string>('');
  const isRightDrag   = useRef(false);
  const boardRef      = useRef<HTMLDivElement>(null);

  // Piece tracker
  const trackerRef      = useRef(new SimpleTracker());
  const prevPieceMapRef = useRef<Record<string, string>>({});
  const initializedRef  = useRef(false);

  const ranks = flipped ? ([...RANKS].reverse() as unknown as typeof RANKS) : RANKS;
  const files = flipped ? ([...FILES].reverse() as unknown as typeof FILES) : FILES;

  // ── Chess state ────────────────────────────────────────────────────────────
  const chess = useMemo(() => {
    const c = new Chess(); try { c.load(fen); } catch {} return c;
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

  const trackedPieces = useMemo((): TrackedPiece[] => {
    const tracker = trackerRef.current;
    const prev    = prevPieceMapRef.current;
    if (!initializedRef.current) { tracker.reset(pieceMap); initializedRef.current = true; }
    else tracker.update(prev, pieceMap);
    prevPieceMapRef.current = { ...pieceMap };
    return tracker.getAll(pieceMap);
  }, [pieceMap]);

  // ── Keyboard ───────────────────────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setArrows([]); setHighlights([]); setSelected(null); setLegalMoves([]);
        setDragPiece(null); dragOriginSq.current = null;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const squareFromPoint = useCallback((cx: number, cy: number): Square | null => {
    const board = boardRef.current;
    if (!board) return null;
    const rect = board.getBoundingClientRect();
    const fi = Math.floor((cx - rect.left)  / SQ);
    const ri = Math.floor((cy - rect.top)   / SQ);
    if (fi < 0 || fi > 7 || ri < 0 || ri > 7) return null;
    return `${files[fi]}${ranks[ri]}` as Square;
  }, [SQ, files, ranks]);

  const selectSquare = useCallback((sq: Square) => {
    setSelected(sq);
    setLegalMoves(chess.moves({ square: sq, verbose: true }) as LegalMove[]);
  }, [chess]);

  const clearSelection = useCallback(() => {
    setSelected(null); setLegalMoves([]);
  }, []);

  const tryMove = useCallback((from: Square, to: Square) => {
    const move = legalMoves.find((m) => m.from === from && m.to === to);
    if (!move) return false;
    onMove(move.flags.includes('p') ? `${from}${to}q` : `${from}${to}`);
    clearSelection();
    return true;
  }, [legalMoves, onMove, clearSelection]);

  // ── Click to move ──────────────────────────────────────────────────────────
  const handleSquareClick = useCallback((sq: Square) => {
    if (!isInteractive) return;
    setArrows([]); setHighlights([]);

    if (selected) {
      if (tryMove(selected, sq)) return;
      const own = playerColor === 'white' ? 'w' : 'b';
      if (pieceMap[sq]?.startsWith(own)) { selectSquare(sq); return; }
      clearSelection(); return;
    }
    const own = playerColor === 'white' ? 'w' : 'b';
    if (pieceMap[sq]?.startsWith(own)) selectSquare(sq);
  }, [isInteractive, selected, tryMove, pieceMap, playerColor, selectSquare, clearSelection]);

  // ── Drag: pointer events on the board ─────────────────────────────────────
  const onBoardPointerDown = useCallback((e: React.PointerEvent) => {
    if (e.button === 2) {
      e.preventDefault();
      const sq = squareFromPoint(e.clientX, e.clientY);
      if (!sq) return;
      dragOriginRef.current = sq;
      dragColorRef.current  = ARROW_COLORS[getModifier(e as unknown as React.MouseEvent)] ?? ARROW_COLORS.none;
      isRightDrag.current   = false;
      return;
    }

    if (e.button !== 0 || !isInteractive) return;
    const sq = squareFromPoint(e.clientX, e.clientY);
    if (!sq) return;
    const own = playerColor === 'white' ? 'w' : 'b';
    if (!pieceMap[sq]?.startsWith(own)) return;

    boardRef.current?.setPointerCapture(e.pointerId);
    dragOriginSq.current = sq;
    setDragPiece(pieceMap[sq]);
    setDragPos({ x: e.clientX, y: e.clientY });
    selectSquare(sq);
    onDragStart?.();
  }, [isInteractive, pieceMap, playerColor, squareFromPoint, selectSquare, onDragStart]);

  const onBoardPointerMove = useCallback((e: React.PointerEvent) => {
    // Piece drag
    if (dragOriginSq.current && dragPiece) {
      setDragPos({ x: e.clientX, y: e.clientY });
      return;
    }
    // Arrow draft
    if (dragOriginRef.current) {
      const sq = squareFromPoint(e.clientX, e.clientY);
      if (!sq || sq === dragOriginRef.current) { setDraftArrow(null); return; }
      isRightDrag.current = true;
      setDraftArrow({ from: dragOriginRef.current, to: sq, color: dragColorRef.current });
      return;
    }
    // Hover tracking for interactive feedback
    if (isInteractive && !dragPiece) {
      const sq = squareFromPoint(e.clientX, e.clientY);
      setHoverSq(sq);
    }
  }, [dragPiece, squareFromPoint, isInteractive]);

  const onBoardPointerUp = useCallback((e: React.PointerEvent) => {
    // Piece drop
    if (e.button === 0 && dragOriginSq.current && dragPiece) {
      const origin = dragOriginSq.current;
      dragOriginSq.current = null;
      setDragPiece(null);
      const to = squareFromPoint(e.clientX, e.clientY);
      if (to && to !== origin) {
        if (!tryMove(origin, to)) clearSelection();
      }
      return;
    }

    // Arrow / highlight finish
    if (e.button === 2 && dragOriginRef.current) {
      e.preventDefault();
      const origin = dragOriginRef.current;
      const color  = dragColorRef.current;
      dragOriginRef.current = null;
      setDraftArrow(null);
      const sq = squareFromPoint(e.clientX, e.clientY);
      if (!sq) { isRightDrag.current = false; return; }

      if (isRightDrag.current && sq !== origin) {
        setArrows((prev) => {
          const idx = prev.findIndex((a) => a.from === origin && a.to === sq);
          return idx >= 0 ? prev.filter((_, i) => i !== idx) : [...prev, { from: origin, to: sq, color }];
        });
      } else {
        setHighlights((prev) => {
          const idx = prev.findIndex((h) => h.square === origin);
          return idx >= 0 ? prev.filter((_, i) => i !== idx) : [...prev, { square: origin, color }];
        });
      }
      isRightDrag.current = false;
    }
  }, [dragPiece, squareFromPoint, tryMove, clearSelection]);

  const onContextMenu = useCallback((e: React.MouseEvent) => e.preventDefault(), []);
  const onDoubleClick = useCallback(() => { setArrows([]); setHighlights([]); }, []);
  const onPointerLeave = useCallback(() => { setHoverSq(null); }, []);

  // ── Legal move kinds ───────────────────────────────────────────────────────
  const legalMoveKinds = useMemo(() => {
    const map: Record<string, MoveKind> = {};
    legalMoves.forEach((m) => { map[m.to] = getMoveKind(m); });
    return map;
  }, [legalMoves]);

  // ── Transitions ────────────────────────────────────────────────────────────
  const moveTrans = reducedMotion
    ? { duration: 0 }
    : { type: 'tween' as const, duration: 0.2, ease: [0.22, 0.68, 0.35, 1.0] as [number, number, number, number] };

  // ── Square background logic ────────────────────────────────────────────────
  const getSquareBg = useCallback((sq: Square, file: string, rank: string) => {
    const light = isLight(file, rank);
    const isSel = selected === sq;
    const isLast = lastMove && (lastMove[0] === sq || lastMove[1] === sq);
    const isHover = hoverSq === sq && isInteractive && !dragPiece;
    const own = playerColor === 'white' ? 'w' : 'b';
    const hasOwnPiece = pieceMap[sq]?.startsWith(own);

    if (isSel)  return light ? LIGHT_SQ_SELECTED : DARK_SQ_SELECTED;
    if (isLast) return light ? LIGHT_SQ_LAST : DARK_SQ_LAST;
    if (isHover && hasOwnPiece) return light ? LIGHT_SQ_HOVER : DARK_SQ_HOVER;
    return light ? LIGHT_SQ : DARK_SQ;
  }, [selected, lastMove, hoverSq, isInteractive, dragPiece, playerColor, pieceMap]);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <>
      {/* Board wrapper with modern shadow and border */}
      <div
        className="relative"
        style={{
          width: BOARD_SIZE, height: BOARD_SIZE,
          boxShadow: '0 8px 32px rgba(0,0,0,0.45), 0 2px 8px rgba(0,0,0,0.3), inset 0 0 0 1px rgba(255,255,255,0.04)',
          border: '2px solid #2a2420',
          outline: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <div
          ref={boardRef}
          className="relative overflow-hidden select-none w-full h-full"
          style={{
            cursor: dragPiece ? 'grabbing' : isInteractive ? 'default' : 'default',
          }}
          onPointerDown={onBoardPointerDown}
          onPointerMove={onBoardPointerMove}
          onPointerUp={onBoardPointerUp}
          onPointerLeave={onPointerLeave}
          onContextMenu={onContextMenu}
          onDoubleClick={onDoubleClick}
        >
          {/* ── Board squares ── */}
          <div className="grid grid-cols-8 w-full h-full">
            {ranks.map((rank, ri) =>
              files.map((file, fi) => {
                const sq = `${file}${rank}` as Square;
                const light = isLight(file, rank);
                const isKingCheck = inCheck && kingSquare === sq;
                const bg = getSquareBg(sq, file, rank);

                return (
                  <div
                    key={sq}
                    onClick={() => handleSquareClick(sq)}
                    className="relative"
                    style={{
                      width: SQ, height: SQ,
                      background: bg,
                      transition: 'background 0.12s ease',
                    }}
                  >
                    {/* King in check — pulsing radial glow */}
                    {isKingCheck && (
                      <div className="absolute inset-0 king-flash" style={{
                        zIndex: 2,
                        background: 'radial-gradient(circle at center, rgba(220,40,40,0.85) 0%, rgba(200,20,20,0.4) 40%, rgba(180,0,0,0.1) 65%, transparent 100%)',
                        boxShadow: 'inset 0 0 12px rgba(255,60,60,0.4)',
                      }} />
                    )}

                    {/* Rank label — left edge */}
                    {fi === 0 && (
                      <span
                        className="absolute top-[3px] left-[4px] leading-none select-none pointer-events-none"
                        style={{
                          color: light ? DARK_SQ : LIGHT_SQ,
                          fontSize: Math.max(9, SQ * 0.17),
                          fontFamily: "'Inter', sans-serif",
                          fontWeight: 600,
                          opacity: 0.85,
                          zIndex: 5,
                        }}
                      >{rank}</span>
                    )}
                    {/* File label — bottom edge */}
                    {ri === 7 && (
                      <span
                        className="absolute bottom-[2px] right-[4px] leading-none select-none pointer-events-none"
                        style={{
                          color: light ? DARK_SQ : LIGHT_SQ,
                          fontSize: Math.max(9, SQ * 0.17),
                          fontFamily: "'Inter', sans-serif",
                          fontWeight: 600,
                          opacity: 0.85,
                          zIndex: 5,
                        }}
                      >{file}</span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* ── Legal move indicators ── */}
          <AnimatePresence>
            {Object.entries(legalMoveKinds).map(([sq, kind], i) => {
              const pos      = animation.getPosition(sq);
              const hasPiece = !!pieceMap[sq];
              return (
                <motion.div
                  key={`dot-${sq}`}
                  className="absolute pointer-events-none"
                  style={{ left: pos.x, top: pos.y, width: SQ, height: SQ, zIndex: 11 }}
                  initial={{ opacity: 0, scale: 0.3 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.3 }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.15,
                    delay: reducedMotion ? 0 : i * 0.015,
                    ease: 'backOut',
                  }}
                >
                  {hasPiece ? (
                    /* Capture ring — subtle inset border */
                    <div className="absolute inset-[3px]" style={{
                      borderRadius: '50%',
                      border: `${Math.max(3, SQ * 0.055)}px solid rgba(0,0,0,0.28)`,
                      background: 'radial-gradient(circle, transparent 60%, rgba(0,0,0,0.08) 100%)',
                    }} />
                  ) : (
                    /* Move dot — clean circle with subtle shadow */
                    <div className="absolute" style={{
                      width: SQ * 0.30, height: SQ * 0.30,
                      borderRadius: '50%',
                      background: 'rgba(0,0,0,0.25)',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                      top: '50%', left: '50%',
                      transform: 'translate(-50%,-50%)',
                    }} />
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>

          {/* ── Pieces ── */}
          <AnimatePresence>
            {trackedPieces.map((tp) => {
              const pos         = animation.getPosition(tp.square);
              const pieceSize   = SQ * 0.88;
              const offset      = (SQ - pieceSize) / 2;
              const isSelected  = selected === tp.square;
              const isDragged   = dragOriginSq.current === tp.square && !!dragPiece;

              return (
                <motion.div
                  key={tp.id}
                  className="absolute pointer-events-none select-none"
                  style={{
                    left: 0, top: 0,
                    width: pieceSize, height: pieceSize,
                    zIndex: isSelected && !isDragged ? 20 : 15,
                    filter: isDragged ? 'none' : 'drop-shadow(0 2px 3px rgba(0,0,0,0.25))',
                  }}
                  initial={{ opacity: 0 }}
                  animate={{
                    x: pos.x + offset,
                    y: pos.y + offset,
                    scale: isSelected && !isDragged ? 1.05 : 1,
                    opacity: isDragged ? 0.2 : 1,
                  }}
                  exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.12 } }}
                  transition={moveTrans}
                >
                  <img
                    src={`/pieces/${tp.piece}.svg`}
                    alt={tp.piece}
                    draggable={false}
                    width={pieceSize}
                    height={pieceSize}
                    className="w-full h-full"
                    style={{ cursor: isInteractive ? 'grab' : 'default' }}
                  />
                </motion.div>
              );
            })}
          </AnimatePresence>

          {/* ── SVG arrows & highlights ── */}
          <SvgOverlay
            arrows={arrows} highlights={highlights} draftArrow={draftArrow}
            files={files} ranks={ranks} sqSize={SQ} boardSize={BOARD_SIZE}
          />
        </div>
      </div>

      {/* ── Drag ghost (rendered outside board to avoid clipping) ── */}
      {dragPiece && (
        <DragGhost piece={dragPiece} x={dragPos.x} y={dragPos.y} size={SQ * 1.08} />
      )}
    </>
  );
}
