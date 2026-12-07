'use client';
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { formatLine, formatScore, MOVE_CLASS_META } from '@/lib/chess';
import type { Grade } from '@/lib/training/grade';
import type { MinedPosition } from '@/lib/training/types';
import { EASE_EXPO } from '@/lib/motion';
import { scoreFor } from './explain';

interface TrainerResultProps {
  position: MinedPosition;
  grade: Grade | null;
  success: boolean;
  verdict: { good: string; bad: string };
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-t border-ink-line py-3">
      <dt className="eyebrow shrink-0">{label}</dt>
      <dd className="tnum min-w-0 text-right font-mono text-[13px] text-bone-dim">{children}</dd>
    </div>
  );
}

/** Verdict and move-by-move comparison shown once a position is resolved. */
export function TrainerResult({ position: p, grade, success, verdict }: TrainerResultProps) {
  const color = p.playerColor;
  const meta = MOVE_CLASS_META[p.class];
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: EASE_EXPO }}
      role="status"
      aria-live="polite"
    >
      <p className={`display text-[40px] ${success ? 'text-good' : 'text-bad'}`}>{success ? verdict.good : verdict.bad}</p>
      <dl className="mt-5">
        <Row label="In the game">
          <span className={meta.tone}>
            {p.playedSan}
            {meta.symbol}
          </span>
          <span className="text-bone-faint"> · −{Math.round(p.loss)} pts</span>
        </Row>
        {grade && !grade.isBest && (
          <Row label="Your move">
            {grade.san}
            <span className="text-bone-faint">
              {' '}
              · {formatScore(scoreFor(grade.scoreAfter, color))} · −{Math.round(grade.loss)} pts
            </span>
          </Row>
        )}
        <Row label="Best">
          <span className="text-good">{p.bestSan}</span>
          <span className="text-bone-faint"> · {formatScore(scoreFor(p.scoreBefore, color))}</span>
        </Row>
        <Row label="Eval swing">
          {formatScore(scoreFor(p.scoreBefore, color))} → {formatScore(scoreFor(p.scoreAfter, color))}
        </Row>
        {!success && grade && grade.replySan.length > 0 && (
          <Row label="Refuted by">{formatLine(grade.fenAfter, grade.replySan)}</Row>
        )}
        <div className="border-t border-ink-line" />
      </dl>
    </motion.div>
  );
}
