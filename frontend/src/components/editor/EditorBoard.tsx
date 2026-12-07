'use client';
import { memo, useCallback, useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useBoardSize } from '@/hooks/useBoardSize';
import { useTheme } from '@/context/ThemeContext';
import { EASE_EXPO, SPRING_PIECE, SPRING_SNAP } from '@/lib/motion';
import { FILES, type PieceEntry } from './position';

export type EditorTool = 'hand' | 'erase' | string;

export const PIECE_CODE = /^[wb][KQRBNP]$/;

interface EditorBoardProps {
  pieces: readonly PieceEntry[];
  orientation: 'white' | 'black';
  /** "hand" moves pieces, "erase" deletes, a piece code ("wN") places that piece. */
  tool: EditorTool;
  onPlace: (code: string, square: string) => void;
  onMove: (id: number, square: string) => void;
  onRemove: (id: number) => void;
}

interface Drag {
  id: number;
  origin: string;
  x: number;
  y: number;
  moved: boolean;
}

const MOVE_THRESHOLD = 4;

interface SquaresProps {
  orientation: 'white' | 'black';
  size: number;
  coordinates: boolean;
}

const Squares = memo(function Squares({ orientation, size, coordinates }: SquaresProps) {
  const files = orientation === 'white' ? [...FILES] : [...FILES].reverse();
  const ranks = orientation === 'white' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const label = Math.max(8, Math.round(size * 0.15));
  return (
    <div className="absolute inset-0 grid grid-cols-8" aria-hidden="true">
      {ranks.map((rank, ri) =>
        files.map((file, fi) => {
          const light = (FILES.indexOf(file) + rank) % 2 === 1;
          const ink = light ? 'var(--sq-dark)' : 'var(--sq-light)';
          return (
            <div key={`${file}${rank}`} className="relative" style={{ width: size, height: size, background: light ? 'var(--sq-light)' : 'var(--sq-dark)' }}>
              {coordinates && fi === 0 && (
                <span className="tnum pointer-events-none absolute left-[4px] top-[3px] font-mono leading-none" style={{ color: ink, fontSize: label, opacity: 0.85 }}>
                  {rank}
                </span>
              )}
              {coordinates && ri === 7 && (
                <span className="pointer-events-none absolute bottom-[3px] right-[4px] font-mono leading-none" style={{ color: ink, fontSize: label, opacity: 0.85 }}>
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

/** Free-form board: pieces can be placed, dragged anywhere, dragged off to delete, or right-clicked away. */
export function EditorBoard({ pieces, orientation, tool, onPlace, onMove, onRemove }: EditorBoardProps) {
  const { showCoordinates } = useTheme();
  const [sizeRef, size] = useBoardSize<HTMLDivElement>({ min: 280, max: 640 });
  const boardRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const sq = size / 8;

  const origin = useCallback(
    (square: string) => {
      const col = FILES.indexOf(square[0]);
      const rank = Number(square[1]);
      return orientation === 'white' ? { x: col * sq, y: (8 - rank) * sq } : { x: (7 - col) * sq, y: (rank - 1) * sq };
    },
    [orientation, sq],
  );

  const squareAt = useCallback(
    (clientX: number, clientY: number): string | null => {
      const rect = boardRef.current?.getBoundingClientRect();
      if (!rect) return null;
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return null;
      const col = Math.floor(x / sq);
      const row = Math.floor(y / sq);
      return orientation === 'white' ? `${FILES[col]}${8 - row}` : `${FILES[7 - col]}${row + 1}`;
    },
    [orientation, sq],
  );

  const local = (e: PointerEvent): { x: number; y: number } => {
    const rect = boardRef.current?.getBoundingClientRect();
    return { x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0) };
  };

  const occupant = (square: string) => pieces.find((p) => p.square === square);
  const isPiece = PIECE_CODE.test(tool);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const square = squareAt(e.clientX, e.clientY);
    if (!square) return;
    const here = occupant(square);
    if (e.button === 2) {
      if (here) onRemove(here.id);
      return;
    }
    if (e.button !== 0) return;
    if (here) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const p = local(e);
      setDrag({ id: here.id, origin: square, x: p.x, y: p.y, moved: false });
    } else if (isPiece) {
      onPlace(tool, square);
    }
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    setHover(squareAt(e.clientX, e.clientY));
    if (!drag) return;
    const p = local(e);
    const start = origin(drag.origin);
    const far = Math.hypot(p.x - (start.x + sq / 2), p.y - (start.y + sq / 2)) > MOVE_THRESHOLD;
    setDrag({ ...drag, x: p.x, y: p.y, moved: drag.moved || far });
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const target = squareAt(e.clientX, e.clientY);
    const dragged = pieces.find((p) => p.id === drag.id);
    setDrag(null);
    if (!dragged) return;
    if (drag.moved) {
      if (target) onMove(drag.id, target);
      else onRemove(drag.id);
    } else if (tool === 'erase') {
      onRemove(drag.id);
    } else if (isPiece) {
      if (dragged.code === tool) onRemove(drag.id);
      else onPlace(tool, drag.origin);
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const code = e.dataTransfer.getData('text/plain');
    const square = squareAt(e.clientX, e.clientY);
    if (square && PIECE_CODE.test(code)) onPlace(code, square);
    setHover(null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const step = arrows[e.key];
    const current = cursor ?? 'e4';
    if (step) {
      e.preventDefault();
      e.stopPropagation();
      const flip = orientation === 'white' ? 1 : -1;
      const f = Math.max(0, Math.min(7, FILES.indexOf(current[0]) + step[0] * flip));
      const r = Math.max(1, Math.min(8, Number(current[1]) + step[1] * flip));
      setCursor(`${FILES[f]}${r}`);
      return;
    }
    const here = occupant(current);
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (here) onRemove(here.id);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (tool === 'erase' && here) onRemove(here.id);
      else if (isPiece) onPlace(tool, current);
    }
  };

  const target = drag?.moved ? hover : null;
  const outside = drag?.moved === true && hover === null;
  const kb = focused ? cursor : null;

  return (
    <div ref={sizeRef} className="aspect-square w-full max-w-[640px]">
      <div
        ref={boardRef}
        role="application"
        aria-label="Board editor. Arrow keys move the cursor, Enter places the selected piece, Delete removes a piece."
        tabIndex={0}
        className="relative touch-none select-none outline-none"
        style={{
          width: size,
          height: size,
          cursor: drag?.moved ? 'grabbing' : tool === 'erase' ? 'crosshair' : isPiece ? 'copy' : 'default',
          boxShadow: '0 0 0 1px rgb(var(--ink-line-strong)), 0 40px 90px -40px rgb(var(--shadow-strong))',
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => setDrag(null)}
        onPointerLeave={() => setHover(null)}
        onContextMenu={(e) => e.preventDefault()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        onKeyDown={onKeyDown}
        onFocus={(e) => {
          setFocused(e.currentTarget.matches(':focus-visible'));
          setCursor((c) => c ?? 'e4');
        }}
        onBlur={() => setFocused(false)}
      >
        <Squares orientation={orientation} size={sq} coordinates={showCoordinates} />
        {target && (
          <motion.div
            className="pointer-events-none absolute left-0 top-0"
            style={{ width: sq, height: sq, boxShadow: 'inset 0 0 0 3px rgb(var(--primary) / 0.9)', zIndex: 4 }}
            initial={false}
            animate={origin(target)}
            transition={SPRING_SNAP}
          />
        )}
        {kb && (
          <motion.div
            className="pointer-events-none absolute left-0 top-0"
            style={{ width: sq, height: sq, boxShadow: 'inset 0 0 0 2px rgb(var(--primary) / 0.6)', zIndex: 4 }}
            initial={false}
            animate={origin(kb)}
            transition={SPRING_SNAP}
          />
        )}
        <AnimatePresence>
          {pieces.map((p) => {
            const dragging = drag?.id === p.id && drag.moved;
            const home = origin(p.square);
            const x = dragging && drag ? drag.x - sq / 2 : home.x;
            const y = dragging && drag ? drag.y - sq / 2 : home.y;
            return (
              <motion.div
                key={p.id}
                className="pointer-events-none absolute left-0 top-0"
                style={{ width: sq, height: sq, zIndex: dragging ? 30 : 5 }}
                initial={{ x, y, scale: 0.5, opacity: 0 }}
                animate={{ x, y, scale: dragging ? 1.12 : 1, opacity: dragging && outside ? 0.45 : 1 }}
                exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.24, ease: EASE_EXPO } }}
                transition={dragging ? { duration: 0 } : SPRING_PIECE}
              >
                <img src={`/pieces/${p.code}.svg`} alt="" draggable={false} className="h-full w-full" style={{ filter: 'drop-shadow(0 1.5px 1.5px rgba(0,0,0,0.28))' }} />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
