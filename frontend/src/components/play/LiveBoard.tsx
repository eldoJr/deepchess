'use client';

import { useState, useCallback, useRef, useEffect, useMemo, memo } from 'react';
import { Chess, type Square } from 'chess.js';

// ─── Constants ────────────────────────────────────────────────────────────────

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const LIGHT_SQ = '#f0d9b5';
const DARK_SQ  = '#b58863';

const ANNOTATION_COLORS: Record<string, string> = {
  none:         '#15781b',
  shift:        '#15781b',
  ctrl:         '#882020',
  alt:          '#003088',
  'shift+ctrl': '#e6a817',
  'shift+alt':  '#e06000',
  'ctrl+alt':   '#6b0fa8',
};

const MOVE_COLORS = {
  normal:    'rgba(0,0,0,0.18)',
  capture:   'rgba(180,30,30,0.55)',
  check:     'rgba(220,50,50,0.75)',
  checkmate: 'rgba(220,0,0,0.85)',
  castle:    'rgba(0,80,200,0.45)',
  enpassant: 'rgba(180,100,0,0.50)',
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface Arrow     { from: Square; to: Square; color: string }
interface Highlight { square: Square; color: string }

interface LegalMove {
  from: Square; to: Square; san: string;
  flags: string; promotion?: string;
}

type MoveKind = 'normal' | 'capture' | 'check' | 'checkmate' | 'castle' | 'enpassant';

// Animated piece flying across the board
interface FlyingPiece {
  id: string;
  piece: string;
  fromX: number; fromY: number;
  toX: number;   toY: number;
  duration: number; // ms
}

// Fading highlight after a move
interface MoveHighlight {
  id: string;
  squares: Square[];
}

interface Props {
  fen: string;
  playerColor: 'white' | 'black';
  lastMove: [string, string] | null;
  isInteractive: boolean;
  inCheck?: boolean;
  kingSquare?: string | null;
  onMove: (move: string) => void;
  onDragStart?: () => void;
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function isLight(file: string, rank: string) {
  return ((['a', 'c', 'e', 'g'].includes(file) ? 0 : 1) + (parseInt(rank) % 2)) % 2 === 0;
}

function squareCenter(sq: string, files: readonly string[], ranks: readonly string[], sqSize: number) {
  const fi = files.indexOf(sq[0] as any);
  const ri = ranks.indexOf(sq[1] as any);
  return { x: fi * sqSize + sqSize / 2, y: ri * sqSize + sqSize / 2 };
}

function squareTopLeft(sq: string, files: readonly string[], ranks: readonly string[], sqSize: number) {
  const fi = files.indexOf(sq[0] as any);
  const ri = ranks.indexOf(sq[1] as any);
  return { x: fi * sqSize, y: ri * sqSize };
}

function getModifierKey(e: React.MouseEvent | MouseEvent): string {
  const parts: string[] = [];
  if (e.shiftKey) parts.push('shift');
  if (e.ctrlKey)  parts.push('ctrl');
  if (e.altKey)   parts.push('alt');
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
  if (clone.isCheck())     return 'check';
  if (flags.includes('c')) return 'capture';
  return 'normal';
}

// ─── SVG Overlay ─────────────────────────────────────────────────────────────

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
    const e = squareCenter(to,   files, ranks, sqSize);
    const dx = e.x - s.x, dy = e.y - s.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    const ux = dx / len, uy = dy / len;
    const headLen = sqSize * 0.38;
    const shorten  = sqSize * 0.12;
    const ex = e.x - ux * shorten, ey = e.y - uy * shorten;
    const hx = ex - ux * headLen,  hy = ey - uy * headLen;
    const px = -uy * headLen * 0.42, py = ux * headLen * 0.42;
    return {
      shaft: `M ${s.x} ${s.y} L ${hx} ${hy}`,
      head:  `M ${hx + px} ${hy + py} L ${ex} ${ey} L ${hx - px} ${hy - py}`,
    };
  }

  return (
    <svg className="absolute inset-0 pointer-events-none" width={boardSize} height={boardSize} style={{ zIndex: 20 }}>
      {highlights.map((h) => {
        const fi = files.indexOf(h.square[0] as any);
        const ri = ranks.indexOf(h.square[1] as any);
        return (
          <rect key={`hl-${h.square}`}
            x={fi * sqSize} y={ri * sqSize} width={sqSize} height={sqSize}
            fill={h.color} fillOpacity={0.55} />
        );
      })}
      {allArrows.map((a, i) => {
        const { shaft, head } = arrowPath(a.from, a.to);
        const isDraft = draftArrow && i === allArrows.length - 1 && draftArrow === a;
        return (
          <g key={`arrow-${i}`} opacity={isDraft ? 0.6 : 0.82}>
            <path d={shaft} stroke={a.color} strokeWidth={sqSize * 0.14} strokeLinecap="round" fill="none" />
            <path d={head}  stroke={a.color} strokeWidth={sqSize * 0.06} strokeLinejoin="round" fill={a.color} />
          </g>
        );
      })}
    </svg>
  );
});

// ─── Move Dots ────────────────────────────────────────────────────────────────

const MoveDot = memo(function MoveDot({ kind, hasPiece, sqSize }: { kind: MoveKind; hasPiece: boolean; sqSize: number }) {
  const color = MOVE_COLORS[kind];
  if (hasPiece) return (
    <div className="absolute inset-0 pointer-events-none"
      style={{ boxShadow: `inset 0 0 0 ${sqSize * 0.1}px ${color}`, zIndex: 10 }} />
  );
  return (
    <div className="absolute pointer-events-none"
      style={{
        width: sqSize * 0.3, height: sqSize * 0.3, borderRadius: '50%',
        background: color, top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)', zIndex: 10,
      }} />
  );
});

// ─── Main Component ───────────────────────────────────────────────────────────

export function LiveBoard({ fen, playerColor, lastMove, isInteractive, inCheck, kingSquare, onMove, onDragStart }: Props) {
  const BOARD_SIZE = 480;
  const SQ = BOARD_SIZE / 8;

  const [selected,   setSelected]   = useState<Square | null>(null);
  const [legalMoves, setLegalMoves] = useState<LegalMove[]>([]);
  const [arrows,     setArrows]     = useState<Arrow[]>([]);
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [draftArrow, setDraftArrow] = useState<{ from: Square; to: Square; color: string } | null>(null);

  // Animated flying piece (AI move or player move)
  const [flyingPiece,    setFlyingPiece]    = useState<FlyingPiece | null>(null);
  // Fading move-highlight squares
  const [moveHighlight,  setMoveHighlight]  = useState<MoveHighlight | null>(null);
  // Squares hidden during animation (piece is "in flight")
  const hiddenSquares = useRef<Set<string>>(new Set());

  const dragOrigin = useRef<Square | null>(null);
  const dragColor  = useRef<string>('');
  const isDragging = useRef(false);
  const boardRef   = useRef<HTMLDivElement>(null);

  const ranks = playerColor === 'black' ? [...RANKS].reverse() : RANKS;
  const files = playerColor === 'black' ? [...FILES].reverse() : FILES;

  const chess = useMemo(() => {
    const c = new Chess();
    try { c.load(fen); } catch {}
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

  // ── Animate a move (used for AI moves from outside) ───────────────────────
  const animateMove = useCallback((from: string, to: string, piece: string, durationMs: number) => {
    const tl = squareTopLeft(from, files, ranks, SQ);
    const tl2 = squareTopLeft(to,  files, ranks, SQ);
    hiddenSquares.current = new Set([from, to]);

    setFlyingPiece({
      id: `${from}-${to}-${Date.now()}`,
      piece,
      fromX: tl.x, fromY: tl.y,
      toX: tl2.x,  toY: tl2.y,
      duration: durationMs,
    });

    // Fade move highlight
    setMoveHighlight({ id: `mh-${Date.now()}`, squares: [from as Square, to as Square] });

    setTimeout(() => {
      setFlyingPiece(null);
      hiddenSquares.current = new Set();
    }, durationMs + 20);
  }, [files, ranks, SQ]);

  // Expose animateMove via ref so BotGameBoard can call it
  const animateMoveRef = useRef(animateMove);
  animateMoveRef.current = animateMove;

  // Attach to DOM node so parent can reach it
  useEffect(() => {
    if (boardRef.current) {
      (boardRef.current as any).__animateMove = (from: string, to: string, piece: string, dur: number) =>
        animateMoveRef.current(from, to, piece, dur);
    }
  });

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') { setArrows([]); setHighlights([]); setSelected(null); setLegalMoves([]); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function squareFromPoint(clientX: number, clientY: number): Square | null {
    const board = boardRef.current;
    if (!board) return null;
    const rect = board.getBoundingClientRect();
    const fi = Math.floor((clientX - rect.left)  / SQ);
    const ri = Math.floor((clientY - rect.top)   / SQ);
    if (fi < 0 || fi > 7 || ri < 0 || ri > 7) return null;
    return `${files[fi]}${ranks[ri]}` as Square;
  }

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
    if (origin === square) return; // treat as click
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
    dragColor.current  = ANNOTATION_COLORS[getModifierKey(e)];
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
    const color  = dragColor.current;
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

  const legalMoveKinds = useMemo(() => {
    const map: Record<string, MoveKind> = {};
    legalMoves.forEach((m) => { map[m.to] = getMoveKind(chess, m); });
    return map;
  }, [legalMoves, chess]);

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
            const light  = isLight(file, rank);
            const piece  = pieceMap[square];
            const isSel  = selected === square;
            const isLast = lastMove && (lastMove[0] === square || lastMove[1] === square);
            const kind   = legalMoveKinds[square];
            const isKingCheck = inCheck && kingSquare === square;
            const isHidden = hiddenSquares.current.has(square);

            let bg = light ? LIGHT_SQ : DARK_SQ;
            if (isLast) bg = light ? '#cdd16f' : '#aaa23a';
            if (isSel)  bg = '#f6f669';

            return (
              <div
                key={square}
                onClick={() => handleSquareClick(square)}
                onPointerDown={(e) => onPointerDown(e, square)}
                onPointerUp={(e) => onPointerUp(e, square)}
                className="relative flex items-center justify-center"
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
                {kind && <MoveDot kind={kind} hasPiece={!!piece} sqSize={SQ} />}
                {piece && !isHidden && (
                  <img
                    src={`/pieces/${piece}.svg`}
                    alt={piece}
                    draggable={false}
                    className="absolute select-none pointer-events-none"
                    style={{ width: SQ * 0.88, height: SQ * 0.88, zIndex: 15 }}
                  />
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Move highlight fade overlay */}
      {moveHighlight && (
        <div key={moveHighlight.id} className="absolute inset-0 pointer-events-none" style={{ zIndex: 18 }}>
          {moveHighlight.squares.map((sq) => {
            const fi = files.indexOf(sq[0] as any);
            const ri = ranks.indexOf(sq[1] as any);
            return (
              <div
                key={sq}
                className="move-highlight-fade absolute"
                style={{ left: fi * SQ, top: ri * SQ, width: SQ, height: SQ,
                  background: 'rgba(255,255,100,0.35)' }}
              />
            );
          })}
        </div>
      )}

      {/* Flying piece animation */}
      {flyingPiece && (
        <img
          key={flyingPiece.id}
          src={`/pieces/${flyingPiece.piece}.svg`}
          alt={flyingPiece.piece}
          draggable={false}
          className="absolute select-none pointer-events-none piece-fly"
          style={{
            width: SQ * 0.88, height: SQ * 0.88,
            zIndex: 50,
            '--from-x': `${flyingPiece.fromX - SQ * 0.06}px`,
            '--from-y': `${flyingPiece.fromY - SQ * 0.06}px`,
            '--to-x':   `${flyingPiece.toX   - SQ * 0.06}px`,
            '--to-y':   `${flyingPiece.toY   - SQ * 0.06}px`,
            '--fly-dur': `${flyingPiece.duration}ms`,
          } as React.CSSProperties}
        />
      )}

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
