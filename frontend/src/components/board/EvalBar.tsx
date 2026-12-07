'use client';

import { motion } from 'framer-motion';
import { formatScore, winChance, type Score } from '@/lib/chess';
import { SPRING_UI } from '@/lib/motion';

interface EvalBarProps {
  /** White's point of view. Null renders an even, muted bar. */
  score: Score | null;
  orientation: 'white' | 'black';
  /** Bar height in px (match the board). */
  height: number;
  width?: number;
}

/** Vertical evaluation bar. The split springs to the win probability. */
export function EvalBar({ score, orientation, height, width = 14 }: EvalBarProps) {
  const white = score ? winChance(score) / 100 : 0.5;
  const whiteOnBottom = orientation === 'white';
  const label = formatScore(score);
  const whiteAhead = white >= 0.5;

  return (
    <div
      className="relative shrink-0 overflow-hidden"
      style={{ width, height, background: '#1c1b19', boxShadow: '0 0 0 1px rgb(var(--ink-line-strong))' }}
      role="meter"
      aria-label={`Evaluation ${label}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(white * 100)}
    >
      <motion.div
        className="absolute inset-x-0 h-full"
        style={{
          background: '#ece8df',
          [whiteOnBottom ? 'bottom' : 'top']: 0,
          transformOrigin: whiteOnBottom ? 'bottom' : 'top',
        }}
        initial={false}
        animate={{ scaleY: white }}
        transition={SPRING_UI}
      />
      <span className="absolute inset-x-0 top-1/2 h-px bg-primary/60" aria-hidden="true" />
      <span
        className="tnum absolute inset-x-0 text-center font-mono text-[8.5px] font-medium leading-none"
        style={{
          [whiteAhead === whiteOnBottom ? 'bottom' : 'top']: 4,
          color: whiteAhead ? '#0b0b0a' : '#ece8df',
        }}
      >
        {label.replace('+', '').replace('\u2212', '')}
      </span>
    </div>
  );
}
