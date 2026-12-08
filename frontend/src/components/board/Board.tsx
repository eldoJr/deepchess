'use client';

import { useState, useCallback, useRef, useEffect, useMemo, memo } from 'react';
import { motion, AnimatePresence, animate, useMotionValue, useReducedMotion } from 'framer-motion';
import { Chess, type Square } from 'chess.js';
import { usePieceAnimation } from '@/hooks/usePieceAnimation';
import { useTheme } from '@/context/ThemeContext';
import { BoardArrows, type Arrow, type Highlight } from '@/components/board/BoardArrows';
import { AnimatedPiece, HELD_SCALE, type Point } from '@/components/board/AnimatedPiece';
import { PromotionPicker } from '@/components/board/PromotionPicker';
import {
  FILES,
  RANKS,
  advanceTrack,
  createTrack,
  pieceMapFromBoard,
  squareDistance,
  type PieceMap,
  type TrackState,
} from '@/lib/board/tracking';
import { kingSquare as findKing, type PromotionPiece } from '@/lib/chess';
import { EASE_EXPO, SPRING_SNAP } from '@/lib/motion';

export type { Arrow } from '@/components/board/BoardArrows';

// ─── Constants ────────────────────────────────────────────────────────────────

const EMBER = 'var(--primary)';

const DRAW_COLORS: Record<string, string> = {
  none: '#ff9f43',
  shift: '#3fae5b',
  ctrl: '#d6453d',
  alt: '#4d7cff',
  'shift+ctrl': '#e6c14a',
};

/** Pointer travel (px) before a press becomes a drag. Below it, it is a click. */
const DRAG_THRESHOLD: Record<string, number> = { mouse: 4, pen: 6, touch: 8 };

/** Time (ms) for a grabbed piece to ease from where it was grabbed to under the cursor. */
const GRAB_CENTER_MS = 180;

const ARROW_KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const MARK_TONES = {
  good: 'var(--good)',
  bad: 'var(--bad)',
  warn: 'var(--warn)',
  info: 'var(--info)',
  primary: 'var(--primary)',
} as const;

// ─── Types ────────────────────────────────────────────────────────────────────

export type MarkTone = keyof typeof MARK_TONES;

export interface SquareMark {
  square: string;
  tone: MarkTone;
}

/** A short-lived badge on a square, e.g. ✓ / ✗ after a puzzle move. */
export interface BoardFeedback {
  /** Change the key to replay the animation. */
  key: string | number;
  square: string;
  kind: 'correct' | 'wrong' | 'best' | 'blunder' | 'mistake' | 'inaccuracy';
}

export type MovableSide = 'white' | 'black' | 'both' | 'none';

export interface BoardProps {
  fen: string;
  /** Which side sits at the bottom. */
  orientation: 'white' | 'black';
  /** Who may move pieces. Defaults to the side at the bottom. */
  movable?: MovableSide;
  lastMove?: readonly [string, string] | null;
  /** Master switch for input (e.g. off while the engine thinks). */
  isInteractive?: boolean;
  /** Override check detection; by default it is derived from the FEN. */
  inCheck?: boolean;
  kingSquare?: string | null;
  /** Called with a UCI move (with promotion suffix when relevant). */
  onMove?: (uci: string) => void;
  onDragStart?: () => void;
  boardSize?: number;
  /** Programmatic arrows (engine lines, hints). Drawn under user arrows. */
  arrows?: readonly Arrow[];
  /** Tinted squares (hint origin, threat, etc). */
  marks?: readonly SquareMark[];
  feedback?: BoardFeedback | null;
  /** Ask which piece to promote to instead of auto-queening. Default true. */
  promotionPicker?: boolean;
  /** Brief red frame on wrong input. Change the value to retrigger. */
  errorKey?: string | number;
}

interface LegalMove {
  from: Square;
  to: Square;
  san: string;
  flags: string;
}

/** A press on a pickable piece; becomes a drag once it passes the threshold. */
interface Grab {
  square: Square;
  piece: string;
  pointerId: number;
  startX: number;
  startY: number;
  /** Cursor minus piece centre at press time (client px). */
  offX: number;
  offY: number;
  threshold: number;
  active: boolean;
  startedAt: number;
  wasSelected: boolean;
}

interface PendingPromotion {
  from: Square;
  to: Square;
  point: Point | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function modifierKey(e: { shiftKey: boolean; ctrlKey: boolean; altKey: boolean }): string {
  const parts: string[] = [];
  if (e.shiftKey) parts.push('shift');
  if (e.ctrlKey) parts.push('ctrl');
  if (e.altKey) parts.push('alt');
  return parts.join('+') || 'none';
}

const FEEDBACK_META: Record<BoardFeedback['kind'], { glyph: string; color: string }> = {
  correct: { glyph: '\u2713', color: 'rgb(var(--good))' },
  best: { glyph: '!!', color: 'rgb(var(--good))' },
  wrong: { glyph: '\u2715', color: 'rgb(var(--bad))' },
  blunder: { glyph: '??', color: 'rgb(var(--bad))' },
  mistake: { glyph: '?', color: 'rgb(var(--primary))' },
  inaccuracy: { glyph: '?!', color: 'rgb(var(--warn))' },
};

// ─── Static squares ───────────────────────────────────────────────────────────

const BoardSquares = memo(function BoardSquares({
  files,
  ranks,
  size,
  coordinates,
}: {
  files: readonly string[];
  ranks: readonly string[];
  size: number;
  coordinates: boolean;
}) {
  const labelSize = Math.max(8, Math.round(size * 0.15));
  return (
    <div className="absolute inset-0 grid grid-cols-8" aria-hidden="true">
      {ranks.map((rank, ri) =>
        files.map((file, fi) => {
          const light = (FILES.indexOf(file as (typeof FILES)[number]) + Number(rank)) % 2 === 1;
          const labelColor = light ? 'var(--sq-dark)' : 'var(--sq-light)';
          return (
            <div
              key={`${file}${rank}`}
              className="relative"
              style={{
                width: size,
                height: size,
                background: light ? 'var(--sq-light)' : 'var(--sq-dark)',
                transition: 'background-color 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {coordinates && fi === 0 && (
                <span
                  className="tnum pointer-events-none absolute left-[4px] top-[3px] select-none font-mono leading-none"
                  style={{ color: labelColor, fontSize: labelSize, opacity: 0.85 }}
                >
                  {rank}
                </span>
              )}
              {coordinates && ri === 7 && (
                <span
                  className="pointer-events-none absolute bottom-[3px] right-[4px] select-none font-mono leading-none"
                  style={{ color: labelColor, fontSize: labelSize, opacity: 0.85 }}
                >
                  {file}
                </span>
              )}
            </div>
          );
        }),
      )}
    </div>
  );
});

// ─── Component ────────────────────────────────────────────────────────────────

/**
 * Interactive chess board.
 *
 * Pieces keep stable identities across positions so every move, capture,
 * castle and promotion animates with spring physics on transforms only.
 * Supports click-to-move, drag-and-drop, keyboard (arrows / Enter / Esc),
 * right-click arrows and square marks, and an animated promotion picker.
 */
export function Board({
  fen,
  orientation,
  movable,
  lastMove = null,
  isInteractive = true,
  inCheck: inCheckProp,
  kingSquare: kingSquareProp,
  onMove,
  onDragStart,
  boardSize: boardSizeProp,
  arrows: externalArrows = [],
  marks = [],
  feedback = null,
  promotionPicker = true,
  errorKey,
}: BoardProps) {
  const BOARD = boardSizeProp ?? 480;
  const SQ = BOARD / 8;
  const reduced = useReducedMotion() ?? false;
  const { showLegalMoves, showCoordinates } = useTheme();
  const flipped = orientation === 'black';
  const side: MovableSide = movable ?? orientation;
  const { getPosition } = usePieceAnimation({ boardSize: BOARD, flipped, reducedMotion: reduced });

  const files = useMemo<readonly string[]>(() => (flipped ? [...FILES].reverse() : FILES), [flipped]);
  const ranks = useMemo<readonly string[]>(() => (flipped ? [...RANKS].reverse() : RANKS), [flipped]);

  // ── Position ────────────────────────────────────────────────────────────────
  const chess = useMemo(() => {
    const c = new Chess();
    try {
      c.load(fen, { skipValidation: true });
    } catch {
      /* unparseable FEN: keep the starting position */
    }
    return c;
  }, [fen]);
  const pieceMap = useMemo<PieceMap>(() => pieceMapFromBoard(chess.board()), [chess]);
  const turn = chess.turn();
  const inCheck = inCheckProp ?? chess.isCheck();
  const checkedKing = kingSquareProp ?? (inCheck ? findKing(fen) : null);

  // Identity tracking derived during render (pure, StrictMode-safe).
  const [track, setTrack] = useState<TrackState>(() => createTrack(pieceMap));
  const [trackedMap, setTrackedMap] = useState<PieceMap>(pieceMap);
  if (trackedMap !== pieceMap) {
    setTrackedMap(pieceMap);
    setTrack(advanceTrack(track, pieceMap));
  }

  // ── Interaction state ───────────────────────────────────────────────────────
  const [selected, setSelected] = useState<Square | null>(null);
  const [hoverSq, setHoverSq] = useState<Square | null>(null);
  const [kbSq, setKbSq] = useState<Square | null>(null);
  const [kbVisible, setKbVisible] = useState(false);
  const [userArrows, setUserArrows] = useState<Arrow[]>([]);
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [draftArrow, setDraftArrow] = useState<Arrow | null>(null);
  const [drag, setDrag] = useState<{ piece: string; square: Square } | null>(null);
  const [drop, setDrop] = useState<{ square: string; point: Point } | null>(null);
  const [snapBack, setSnapBack] = useState<{ key: number; square: string; point: Point } | null>(null);
  const [promotion, setPromotion] = useState<PendingPromotion | null>(null);

  const boardRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const pointerPos = useRef<Point>({ x: 0, y: 0 });
  const grab = useRef<Grab | null>(null);
  /** Ghost top-left in client px, read at drop time so the piece lands from exactly where it is drawn. */
  const ghostPos = useRef<Point>({ x: 0, y: 0 });
  const ghostRaf = useRef<number | null>(null);
  const arrowOrigin = useRef<Square | null>(null);
  const arrowColor = useRef(DRAW_COLORS.none);
  const arrowDragged = useRef(false);
  const errorGlow = useMotionValue(0);

  const canInteract = isInteractive && side !== 'none' && Boolean(onMove);

  // A new position invalidates selection and any pending promotion.
  const [selectionFen, setSelectionFen] = useState(fen);
  if (selectionFen !== fen) {
    setSelectionFen(fen);
    if (selected) setSelected(null);
    if (promotion) setPromotion(null);
  }
  useEffect(() => {
    setDrop(null);
    setSnapBack(null);
  }, [track.epoch]);
  useEffect(() => {
    if (!canInteract) {
      setSelected(null);
      setPromotion(null);
    }
  }, [canInteract]);

  // Wrong input: the frame briefly glows red. The board itself never moves.
  const firstError = useRef(true);
  useEffect(() => {
    if (firstError.current) {
      firstError.current = false;
      return;
    }
    if (errorKey === undefined) return;
    const c = animate(errorGlow, [0, 1, 0], { duration: reduced ? 0.01 : 0.7, times: [0, 0.18, 1], ease: EASE_EXPO });
    return () => c.stop();
  }, [errorKey, reduced, errorGlow]);

  // ── Legal moves ─────────────────────────────────────────────────────────────
  const legalMoves = useMemo<LegalMove[]>(
    () => (selected ? (chess.moves({ square: selected, verbose: true }) as LegalMove[]) : []),
    [chess, selected],
  );
  const legalByTarget = useMemo(() => new Map(legalMoves.map((m) => [m.to as string, m] as const)), [legalMoves]);

  /** A piece is pickable if it belongs to a movable side and it is that side's turn. */
  const isPickable = useCallback(
    (sq: string) => {
      const code = pieceMap[sq];
      if (!code || code[0] !== turn) return false;
      if (side === 'both') return true;
      return code[0] === (side === 'white' ? 'w' : 'b');
    },
    [pieceMap, turn, side],
  );

  const squareFromPoint = useCallback(
    (cx: number, cy: number): Square | null => {
      const board = boardRef.current;
      if (!board) return null;
      const rect = board.getBoundingClientRect();
      const fi = Math.floor((cx - rect.left) / SQ);
      const ri = Math.floor((cy - rect.top) / SQ);
      if (fi < 0 || fi > 7 || ri < 0 || ri > 7) return null;
      return `${files[fi]}${ranks[ri]}` as Square;
    },
    [SQ, files, ranks],
  );

  const emit = useCallback(
    (from: Square, to: Square, promo: PromotionPiece | undefined, point: Point | null) => {
      if (point) setDrop({ square: from, point });
      onMove?.(`${from}${to}${promo ?? ''}`);
      setSelected(null);
    },
    [onMove],
  );

  const commit = useCallback(
    (from: Square, to: Square, point: Point | null) => {
      const move = chess.moves({ square: from, verbose: true }).find((m) => m.to === to);
      if (!move) return false;
      if (move.flags.includes('p')) {
        if (promotionPicker) {
          setPromotion({ from, to, point });
          setSelected(null);
        } else emit(from, to, 'q', point);
        return true;
      }
      emit(from, to, undefined, point);
      return true;
    },
    [chess, emit, promotionPicker],
  );

  /** Shared by click, tap and keyboard activation. */
  const activate = useCallback(
    (sq: Square) => {
      if (!canInteract) return;
      if (selected && legalByTarget.has(sq)) {
        commit(selected, sq, null);
        return;
      }
      if (isPickable(sq)) setSelected(sq === selected ? null : sq);
      else setSelected(null);
    },
    [canInteract, selected, legalByTarget, commit, isPickable],
  );

  // ── Drag ghost ──────────────────────────────────────────────────────────────

  /**
   * Places the ghost. It starts exactly over the grabbed piece and eases the
   * grab offset to zero, so the piece never jumps under the cursor.
   */
  const positionGhost = useCallback(() => {
    if (ghostRaf.current !== null) cancelAnimationFrame(ghostRaf.current);
    const step = () => {
      ghostRaf.current = null;
      const g = grab.current;
      if (!g?.active) return;
      const t = reduced ? 1 : Math.min(1, (performance.now() - g.startedAt) / GRAB_CENTER_MS);
      const remaining = Math.pow(1 - t, 3);
      const { x, y } = pointerPos.current;
      const gx = x - SQ / 2 - g.offX * remaining;
      const gy = y - SQ / 2 - g.offY * remaining;
      ghostPos.current = { x: gx, y: gy };
      const el = ghostRef.current;
      if (el) el.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
      if (t < 1) ghostRaf.current = requestAnimationFrame(step);
    };
    step();
  }, [SQ, reduced]);

  useEffect(
    () => () => {
      if (ghostRaf.current !== null) cancelAnimationFrame(ghostRaf.current);
    },
    [],
  );

  /** Ghost position relative to the board, i.e. where a dropped piece starts its settle. */
  const ghostBoardPoint = useCallback((): Point | null => {
    const rect = boardRef.current?.getBoundingClientRect();
    return rect ? { x: ghostPos.current.x - rect.left, y: ghostPos.current.y - rect.top } : null;
  }, []);

  const endGrab = useCallback(() => {
    grab.current = null;
    if (ghostRaf.current !== null) cancelAnimationFrame(ghostRaf.current);
    ghostRaf.current = null;
    setDrag(null);
  }, []);

  /** Sends the dragged piece gliding back to its square. */
  const returnHome = useCallback((square: Square, point: Point | null) => {
    if (point) setSnapBack((prev) => ({ key: (prev?.key ?? 0) + 1, square, point }));
  }, []);

  // ── Pointer handling ────────────────────────────────────────────────────────
  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (promotion) return;
      const sq = squareFromPoint(e.clientX, e.clientY);
      if (!sq) return;

      if (e.button === 2) {
        e.preventDefault();
        arrowOrigin.current = sq;
        arrowColor.current = DRAW_COLORS[modifierKey(e)] ?? DRAW_COLORS.none;
        arrowDragged.current = false;
        return;
      }
      if (e.button !== 0) return;

      setUserArrows([]);
      setHighlights([]);
      if (!canInteract) return;

      if (selected && legalByTarget.has(sq)) {
        commit(selected, sq, null);
        return;
      }
      if (!isPickable(sq)) {
        setSelected(null);
        return;
      }

      // Arm a grab; it only becomes a drag after the pointer travels past the threshold.
      const rect = boardRef.current?.getBoundingClientRect();
      const home = getPosition(sq);
      const cx = (rect?.left ?? 0) + home.x + SQ / 2;
      const cy = (rect?.top ?? 0) + home.y + SQ / 2;
      grab.current = {
        square: sq,
        piece: pieceMap[sq],
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        offX: e.clientX - cx,
        offY: e.clientY - cy,
        threshold: DRAG_THRESHOLD[e.pointerType] ?? DRAG_THRESHOLD.mouse,
        active: false,
        startedAt: 0,
        wasSelected: selected === sq,
      };
      pointerPos.current = { x: e.clientX, y: e.clientY };
      boardRef.current?.setPointerCapture(e.pointerId);
      setSelected(sq);
    },
    [promotion, squareFromPoint, canInteract, selected, legalByTarget, commit, isPickable, getPosition, SQ, pieceMap],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const sq = squareFromPoint(e.clientX, e.clientY);
      const g = grab.current;
      if (g && g.pointerId === e.pointerId) {
        pointerPos.current = { x: e.clientX, y: e.clientY };
        if (!g.active) {
          if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < g.threshold) return;
          g.active = true;
          g.startedAt = performance.now();
          setDrag({ piece: g.piece, square: g.square });
          onDragStart?.();
        }
        positionGhost();
        setHoverSq(sq);
        return;
      }
      if (arrowOrigin.current) {
        if (!sq || sq === arrowOrigin.current) {
          setDraftArrow(null);
          return;
        }
        arrowDragged.current = true;
        setDraftArrow({ from: arrowOrigin.current, to: sq, color: arrowColor.current });
        return;
      }
      setHoverSq(sq);
    },
    [squareFromPoint, positionGhost, onDragStart],
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const sq = squareFromPoint(e.clientX, e.clientY);
      const g = grab.current;

      if (e.button === 0 && g) {
        const point = g.active ? ghostBoardPoint() : null;
        endGrab();
        if (!g.active) {
          // A click: pressing an already-selected piece toggles it off.
          if (g.wasSelected) setSelected(null);
          return;
        }
        if (sq && sq !== g.square) {
          if (!commit(g.square, sq, point)) {
            setSelected(null);
            returnHome(g.square, point);
          }
          return;
        }
        // Dropped on its own square or off the board: glide home, keep it selected.
        returnHome(g.square, point);
        return;
      }

      if (e.button === 2 && arrowOrigin.current) {
        e.preventDefault();
        const origin = arrowOrigin.current;
        arrowOrigin.current = null;
        setDraftArrow(null);
        if (!sq) return;
        const color = arrowColor.current;
        if (arrowDragged.current && sq !== origin) {
          setUserArrows((prev) =>
            prev.some((a) => a.from === origin && a.to === sq)
              ? prev.filter((a) => !(a.from === origin && a.to === sq))
              : [...prev, { from: origin, to: sq, color }],
          );
        } else {
          setHighlights((prev) =>
            prev.some((h) => h.square === origin)
              ? prev.filter((h) => h.square !== origin)
              : [...prev, { square: origin, color }],
          );
        }
      }
    },
    [squareFromPoint, commit, ghostBoardPoint, endGrab, returnHome],
  );

  const onPointerCancel = useCallback(() => {
    const g = grab.current;
    if (g?.active) returnHome(g.square, ghostBoardPoint());
    endGrab();
    arrowOrigin.current = null;
    setDraftArrow(null);
  }, [endGrab, returnHome, ghostBoardPoint]);

  // ── Keyboard ────────────────────────────────────────────────────────────────
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Escape') {
        setSelected(null);
        setPromotion(null);
        setUserArrows([]);
        setHighlights([]);
        return;
      }
      const delta = ARROW_KEYS[e.key];
      if (delta && canInteract) {
        e.preventDefault();
        e.stopPropagation();
        setKbVisible(true);
        setKbSq((cur) => {
          const base = cur ?? (flipped ? 'e7' : 'e2');
          const fi = Math.max(0, Math.min(7, files.indexOf(base[0]) + delta[0]));
          const ri = Math.max(0, Math.min(7, ranks.indexOf(base[1]) + delta[1]));
          return `${files[fi]}${ranks[ri]}` as Square;
        });
        return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && kbSq) {
        e.preventDefault();
        activate(kbSq);
      }
    },
    [files, ranks, flipped, kbSq, activate, canInteract],
  );

  // ── Derived visuals ─────────────────────────────────────────────────────────
  const showHover =
    hoverSq !== null && canInteract && (legalByTarget.has(hoverSq) || (isPickable(hoverSq) && drag === null));
  const reticleSq: Square | null = kbVisible && kbSq ? kbSq : showHover ? hoverSq : null;
  const reticleStrong = reticleSq !== null && legalByTarget.has(reticleSq);

  const dropFor = (from: string | null): Point | null => (drop && from === drop.square ? drop.point : null);
  const enterDelay = (square: string): number => {
    if (track.epoch !== 0 || reduced) return 0;
    const col = files.indexOf(square[0]);
    const row = ranks.indexOf(square[1]);
    return (7 - row) * 0.035 + col * 0.01;
  };

  const cursor = drag
    ? 'grabbing'
    : canInteract && hoverSq
      ? isPickable(hoverSq)
        ? 'grab'
        : legalByTarget.has(hoverSq)
          ? 'pointer'
          : 'default'
      : 'default';

  const lastMoveKey = lastMove ? lastMove.join('') : '';
  const allArrows = useMemo(() => [...externalArrows, ...userArrows], [externalArrows, userArrows]);
  const promoPos = promotion ? getPosition(promotion.to) : null;
  const promoColor: 'w' | 'b' = promotion?.to[1] === '8' ? 'w' : 'b';
  const fbMeta = feedback ? FEEDBACK_META[feedback.kind] : null;

  return (
    <>
      <motion.div
        className="relative"
        style={{
          width: BOARD,
          height: BOARD,
          boxShadow: '0 0 0 1px rgb(var(--ink-line-strong)), 0 40px 90px -40px rgb(var(--shadow-strong))',
        }}
      >
        <div
          ref={boardRef}
          role="application"
          aria-label="Chess board. Arrow keys move the cursor, Enter selects or moves, Escape clears."
          tabIndex={0}
          className="relative h-full w-full touch-none select-none overflow-hidden outline-none"
          style={{ cursor }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onPointerLeave={() => setHoverSq(null)}
          onContextMenu={(e) => e.preventDefault()}
          onDoubleClick={() => {
            setUserArrows([]);
            setHighlights([]);
          }}
          onFocus={(e) => setKbVisible(e.currentTarget.matches(':focus-visible'))}
          onBlur={() => setKbVisible(false)}
          onKeyDown={onKeyDown}
        >
          <BoardSquares files={files} ranks={ranks} size={SQ} coordinates={showCoordinates} />

          {/* Programmatic marks */}
          <AnimatePresence>
            {marks.map((m) => {
              const p = getPosition(m.square);
              return (
                <motion.div
                  key={`mark-${m.square}-${m.tone}`}
                  className="pointer-events-none absolute left-0 top-0"
                  style={{ width: SQ, height: SQ, x: p.x, y: p.y, zIndex: 1, background: `rgb(${MARK_TONES[m.tone]} / 0.38)` }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5, ease: EASE_EXPO }}
                />
              );
            })}
          </AnimatePresence>

          {/* Last move */}
          {lastMove &&
            lastMove.map((sq, i) => {
              const p = getPosition(sq);
              return (
                <motion.div
                  key={`last-${lastMoveKey}-${sq}`}
                  className="pointer-events-none absolute left-0 top-0"
                  style={{
                    width: SQ,
                    height: SQ,
                    x: p.x,
                    y: p.y,
                    zIndex: 1,
                    background: `rgb(${EMBER} / ${i === 1 ? 0.34 : 0.22})`,
                  }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5, ease: EASE_EXPO, delay: reduced ? 0 : 0.1 }}
                />
              );
            })}

          {/* Selection */}
          {selected && (
            <motion.div
              className="pointer-events-none absolute left-0 top-0"
              style={{ width: SQ, height: SQ, zIndex: 2, background: `rgb(${EMBER} / 0.42)` }}
              initial={{ opacity: 0, x: getPosition(selected).x, y: getPosition(selected).y }}
              animate={{ opacity: 1, x: getPosition(selected).x, y: getPosition(selected).y }}
              transition={{ ...SPRING_SNAP, opacity: { duration: 0.3, ease: EASE_EXPO } }}
            />
          )}

          {/* King in check */}
          {inCheck && checkedKing && (
            <motion.div
              key={`check-${checkedKing}-${fen}`}
              className="pointer-events-none absolute left-0 top-0"
              style={{
                width: SQ,
                height: SQ,
                x: getPosition(checkedKing).x,
                y: getPosition(checkedKing).y,
                zIndex: 3,
                background:
                  'radial-gradient(circle at center, rgba(224,48,48,0.9) 0%, rgba(200,30,30,0.45) 42%, rgba(180,0,0,0) 72%)',
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: reduced ? 0.8 : [0, 1, 0.55, 1, 0.75] }}
              transition={{ duration: 1.1, ease: 'easeInOut', delay: 0.15 }}
            />
          )}

          {/* Cursor reticle (hover or keyboard) */}
          {reticleSq && (
            <motion.div
              className="pointer-events-none absolute left-0 top-0"
              style={{
                width: SQ,
                height: SQ,
                zIndex: 4,
                boxShadow: `inset 0 0 0 ${reticleStrong ? 3 : 2}px rgb(${EMBER} / ${reticleStrong ? 0.95 : 0.55})`,
              }}
              initial={false}
              animate={{ x: getPosition(reticleSq).x, y: getPosition(reticleSq).y }}
              transition={SPRING_SNAP}
            />
          )}

          {/* Legal move markers */}
          <AnimatePresence>
            {showLegalMoves &&
              legalMoves.map((m) => {
                const p = getPosition(m.to);
                const capture = m.flags.includes('c') || m.flags.includes('e');
                return (
                  <motion.div
                    key={`dot-${selected}-${m.to}`}
                    className="pointer-events-none absolute left-0 top-0 flex items-center justify-center"
                    style={{ width: SQ, height: SQ, x: p.x, y: p.y, zIndex: 11 }}
                    initial={{ opacity: 0, scale: 0.3 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.12 } }}
                    transition={{
                      duration: reduced ? 0 : 0.45,
                      ease: EASE_EXPO,
                      delay: reduced || !selected ? 0 : squareDistance(selected, m.to) * 0.022,
                    }}
                  >
                    {capture ? (
                      <span
                        className="absolute rounded-full"
                        style={{ inset: SQ * 0.04, border: `${Math.max(3, SQ * 0.07)}px solid rgba(11,11,10,0.34)` }}
                      />
                    ) : (
                      <span
                        className="rounded-full"
                        style={{ width: SQ * 0.26, height: SQ * 0.26, background: 'rgba(11,11,10,0.3)' }}
                      />
                    )}
                  </motion.div>
                );
              })}
          </AnimatePresence>

          {/* Pieces */}
          <AnimatePresence initial>
            {track.pieces.map((tp) => (
              <AnimatedPiece
                key={tp.id}
                id={tp.id}
                piece={tp.piece}
                square={tp.square}
                from={tp.from}
                target={getPosition(tp.square)}
                squareSize={SQ}
                selected={selected === tp.square}
                dragged={drag?.square === tp.square || promotion?.from === tp.square}
                reducedMotion={reduced}
                enterDelay={enterDelay(tp.square)}
                dropFrom={dropFor(tp.from)}
                returnFrom={snapBack && snapBack.square === tp.square ? snapBack : null}
              />
            ))}
          </AnimatePresence>

          {/* Landing ripple */}
          {track.impact && track.epoch > 0 && !reduced && (
            <motion.span
              key={`impact-${track.epoch}`}
              className="pointer-events-none absolute left-0 top-0 rounded-full"
              style={{
                width: SQ,
                height: SQ,
                x: getPosition(track.impact.square).x,
                y: getPosition(track.impact.square).y,
                zIndex: 26,
                border: `${track.impact.capture ? 2 : 1}px solid rgb(${EMBER} / 0.9)`,
              }}
              initial={{ scale: 0.35, opacity: 0 }}
              animate={{ scale: track.impact.capture ? 1.5 : 1.3, opacity: [0, 0.7, 0] }}
              transition={{ duration: track.impact.capture ? 0.7 : 0.55, ease: EASE_EXPO, delay: 0.14 }}
            />
          )}

          {/* Feedback badge */}
          <AnimatePresence>
            {feedback && fbMeta && (
              <motion.span
                key={`fb-${feedback.key}`}
                className="pointer-events-none absolute left-0 top-0 flex items-center justify-center rounded-full font-mono font-semibold"
                style={{
                  width: SQ * 0.4,
                  height: SQ * 0.4,
                  x: getPosition(feedback.square).x + SQ * 0.68,
                  y: getPosition(feedback.square).y - SQ * 0.08,
                  zIndex: 32,
                  fontSize: SQ * 0.18,
                  background: fbMeta.color,
                  color: 'rgb(11 11 10)',
                  boxShadow: '0 4px 12px rgb(0 0 0 / 0.35)',
                }}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.2 } }}
                transition={{ type: 'spring', stiffness: 600, damping: 22, delay: 0.18 }}
              >
                {fbMeta.glyph}
              </motion.span>
            )}
          </AnimatePresence>

          <BoardArrows
            arrows={allArrows}
            highlights={highlights}
            draftArrow={draftArrow}
            files={files}
            ranks={ranks}
            sqSize={SQ}
            boardSize={BOARD}
          />

          {/* Promotion picker */}
          <AnimatePresence>
            {promotion && promoPos && (
              <PromotionPicker
                color={promoColor}
                x={promoPos.x}
                y={promoPos.y}
                squareSize={SQ}
                downward={promoPos.y < BOARD / 2}
                onPick={(p) => {
                  emit(promotion.from, promotion.to, p, promotion.point);
                  setPromotion(null);
                }}
                onCancel={() => setPromotion(null)}
              />
            )}
          </AnimatePresence>
        </div>
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            zIndex: 35,
            opacity: errorGlow,
            boxShadow: 'inset 0 0 0 2px rgb(var(--bad)), inset 0 0 28px rgb(var(--bad) / 0.28)',
          }}
        />
        <span className="sr-only" role="status" aria-live="polite">
          {lastMove ? `Last move ${lastMove[0]} to ${lastMove[1]}` : ''}
        </span>
      </motion.div>

      {/* Drag ghost lives outside the board so it never clips. */}
      {drag && (
        <div
          ref={(el) => {
            ghostRef.current = el;
            if (el) positionGhost();
          }}
          className="pointer-events-none fixed left-0 top-0 select-none"
          style={{ width: SQ, height: SQ, zIndex: 9999, willChange: 'transform' }}
          aria-hidden="true"
        >
          <motion.img
            src={`/pieces/${drag.piece}.svg`}
            alt=""
            draggable={false}
            className="absolute"
            style={{
              left: SQ * 0.05,
              top: SQ * 0.05,
              width: SQ * 0.9,
              height: SQ * 0.9,
              filter: 'drop-shadow(0 5px 6px rgba(0,0,0,0.26))',
            }}
            initial={{ scale: 1 }}
            animate={{ scale: reduced ? 1 : HELD_SCALE }}
            transition={{ duration: 0.18, ease: EASE_EXPO }}
          />
        </div>
      )}
    </>
  );
}
