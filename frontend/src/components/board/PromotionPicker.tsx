'use client';

import { motion } from 'framer-motion';
import type { PromotionPiece } from '@/lib/chess';
import { EASE_EXPO, SPRING_SNAP } from '@/lib/motion';

const ORDER: readonly PromotionPiece[] = ['q', 'n', 'r', 'b'];

interface Props {
  color: 'w' | 'b';
  /** Top-left of the target square, board pixels. */
  x: number;
  y: number;
  squareSize: number;
  /** Stack grows downward when true (target on the top edge of the board). */
  downward: boolean;
  onPick: (p: PromotionPiece) => void;
  onCancel: () => void;
}

export function PromotionPicker({ color, x, y, squareSize, downward, onPick, onCancel }: Props) {
  return (
    <>
      <motion.button
        type="button"
        aria-label="Cancel promotion"
        className="absolute inset-0 cursor-default bg-ink/50"
        style={{ zIndex: 40 }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3, ease: EASE_EXPO }}
        onClick={onCancel}
      />
      <div
        role="menu"
        aria-label="Promote to"
        className="absolute flex"
        style={{
          left: x,
          top: downward ? y : y - squareSize * 3,
          width: squareSize,
          zIndex: 41,
          flexDirection: downward ? 'column' : 'column-reverse',
        }}
      >
        {ORDER.map((p, i) => (
          <motion.button
            key={p}
            role="menuitem"
            type="button"
            aria-label={{ q: 'Queen', n: 'Knight', r: 'Rook', b: 'Bishop' }[p]}
            onClick={() => onPick(p)}
            className="group relative flex items-center justify-center bg-ink-raised outline-none"
            style={{ width: squareSize, height: squareSize, boxShadow: 'inset 0 0 0 1px rgb(var(--ink-line-strong))' }}
            initial={{ opacity: 0, y: downward ? -12 : 12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ ...SPRING_SNAP, delay: i * 0.035 }}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
          >
            <span className="absolute inset-0 bg-primary/0 transition-colors duration-400 ease-expo group-hover:bg-primary/15 group-focus-visible:bg-primary/20" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/pieces/${color}${p.toUpperCase()}.svg`}
              alt=""
              draggable={false}
              className="relative h-[86%] w-[86%]"
            />
          </motion.button>
        ))}
      </div>
    </>
  );
}
