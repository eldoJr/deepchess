'use client';

import { useEffect, useRef, memo } from 'react';
import { motion } from 'framer-motion';
import { EASE_EXPO, SPRING_UI } from '@/lib/motion';
import { MOVE_CLASS_META, type MoveClass } from '@/lib/chess';

interface Props {
  moves: readonly string[];
  /** Index of the highlighted ply; -1 means the starting position. */
  currentIndex?: number;
  onClickMove?: (index: number) => void;
  /** Optional per-ply classification shown as a coloured glyph. */
  annotations?: readonly (MoveClass | null | undefined)[];
  /** Move number of the first ply when the game starts from a custom FEN. */
  startMoveNumber?: number;
  emptyText?: string;
}

function moveMark(san: string): { label: string; className: string } | null {
  if (san.includes('#')) return { label: '#', className: 'text-red-400' };
  if (san.includes('+')) return { label: '+', className: 'text-amber-300' };
  if (san.includes('=')) return { label: '=Q', className: 'text-violet-300' };
  if (san.startsWith('O-O')) return { label: 'O', className: 'text-sky-300' };
  return null;
}

interface CellProps {
  san: string;
  index: number;
  active: boolean;
  onClick?: (index: number) => void;
  annotation?: MoveClass | null;
}

const MoveCell = memo(function MoveCell({ san, index, active, onClick, annotation }: CellProps) {
  const meta = annotation && annotation !== 'good' ? MOVE_CLASS_META[annotation] : null;
  const mark = meta ? { label: meta.symbol || '\u2022', className: meta.tone } : moveMark(san);
  return (
    <button
      onClick={() => onClick?.(index)}
      aria-current={active ? 'true' : undefined}
      className={`relative flex flex-1 items-center gap-1.5 px-2.5 py-[7px] text-left font-mono text-[11px] transition-colors duration-400 ease-expo ${
        active ? 'text-bone' : 'text-bone-faint hover:text-bone'
      }`}
    >
      {active && (
        <motion.span
          layoutId="move-active"
          className="absolute inset-0 bg-surface-hover"
          style={{ boxShadow: 'inset 2px 0 0 rgb(var(--primary))' }}
          transition={SPRING_UI}
        />
      )}
      <span className="relative truncate">{san}</span>
      {mark && <span className={`relative shrink-0 text-[9px] font-medium ${mark.className}`}>{mark.label}</span>}
    </button>
  );
});

export const GameMoveList = memo(function GameMoveList({
  moves,
  currentIndex,
  onClickMove,
  annotations,
  startMoveNumber = 1,
  emptyText = 'Awaiting the first move.',
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const latest = moves.length - 1;
  const active = currentIndex ?? latest;

  const rows: { n: number; w: string; b?: string }[] = [];
  for (let i = 0; i < moves.length; i += 2) rows.push({ n: i / 2 + startMoveNumber, w: moves[i], b: moves[i + 1] });

  useEffect(() => {
    const root = scrollRef.current;
    const el = root?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!root || !el) return;
    // Scroll only this list. scrollIntoView would also scroll every scrollable ancestor
    // (such as the analysis side panel) and push the engine lines out of view.
    const box = root.getBoundingClientRect();
    const row = el.getBoundingClientRect();
    if (row.top < box.top) root.scrollBy({ top: row.top - box.top, behavior: 'smooth' });
    else if (row.bottom > box.bottom) root.scrollBy({ top: row.bottom - box.bottom, behavior: 'smooth' });
  }, [moves.length, active]);

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto">
      {rows.length === 0 && (
        <div className="px-4 py-8">
          <p className="display-serif text-[15px] text-bone-faint">{emptyText}</p>
        </div>
      )}
      {rows.map(({ n, w, b }, r) => (
        <motion.div
          key={n}
          className="flex items-stretch border-b border-ink-line/60"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_EXPO }}
        >
          <span className="tnum flex w-7 shrink-0 items-center justify-center font-mono text-[9px] text-bone-faint/70">
            {n}
          </span>
          <MoveCell san={w} index={r * 2} active={active === r * 2} onClick={onClickMove} annotation={annotations?.[r * 2]} />
          {b !== undefined ? (
            <MoveCell san={b} index={r * 2 + 1} active={active === r * 2 + 1} onClick={onClickMove} annotation={annotations?.[r * 2 + 1]} />
          ) : (
            <div className="flex-1" />
          )}
        </motion.div>
      ))}
    </div>
  );
});
