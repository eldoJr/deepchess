'use client';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui';
import { MOVE_CLASS_META } from '@/lib/chess';
import { EASE_EXPO } from '@/lib/motion';
import { swingLabel, type MoveReview } from './review';

function ColourRule({ color }: { color: string }) {
  return (
    <motion.span
      aria-hidden="true"
      className="block h-px w-full origin-left"
      style={{ background: color }}
      initial={{ scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ duration: 0.9, ease: EASE_EXPO }}
    />
  );
}

function Better({ review }: { review: MoveReview }) {
  if (review.cls === 'best' || !review.bestSan) return null;
  return (
    <div className="mt-5 border-t border-ink-line pt-4">
      <span className="eyebrow">Better was</span>
      <p className="display mt-2 text-[24px] text-bone">{review.bestSan}</p>
      {review.bestLine && <p className="tnum mt-2 font-mono text-[12.5px] leading-relaxed text-bone-faint">{review.bestLine}</p>}
    </div>
  );
}

export function CoachCard({ review }: { review: MoveReview }) {
  const meta = MOVE_CLASS_META[review.cls];
  return (
    <motion.article
      key={review.ply}
      aria-label={`Coach feedback: ${meta.label}`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.7, ease: EASE_EXPO }}
    >
      <ColourRule color={meta.color} />
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <span className="eyebrow" style={{ color: meta.color }}>
          {meta.label}
          {meta.symbol && <span className="ml-1.5">{meta.symbol}</span>}
        </span>
        <span className="tnum font-mono text-[12.5px] text-bone-faint" title="Evaluation before and after your move">
          {swingLabel(review)}
        </span>
      </div>
      <p className="display mt-3 text-[34px] text-bone">{review.san}</p>
      <p className="mt-3 text-[14.5px] leading-relaxed text-bone-dim">{review.reason}</p>
      <Better review={review} />
    </motion.article>
  );
}

interface StrictAlertProps {
  review: MoveReview;
  onTakeBack: () => void;
  onPlayOn: () => void;
}

export function StrictAlert({ review, onTakeBack, onPlayOn }: StrictAlertProps) {
  const meta = MOVE_CLASS_META[review.cls];
  return (
    <motion.div
      role="alertdialog"
      aria-label="Coach warning"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.6, ease: EASE_EXPO }}
    >
      <ColourRule color={meta.color} />
      <span className="eyebrow mt-4 block" style={{ color: meta.color }}>
        Hold on, {meta.label.toLowerCase()}
      </span>
      <p className="display mt-3 text-[34px] text-bone">
        {review.san} <span className="display-serif text-bone-dim">looks wrong.</span>
      </p>
      <p className="mt-3 text-[14.5px] leading-relaxed text-bone-dim">{review.reason}</p>
      <Better review={review} />
      <div className="mt-6 flex flex-wrap gap-2">
        <Button variant="primary" icon={<ArrowLeft size={14} strokeWidth={1.75} />} onClick={onTakeBack}>
          Take back
        </Button>
        <Button trailing={<ArrowRight size={14} strokeWidth={1.75} />} onClick={onPlayOn}>
          Play on
        </Button>
      </div>
    </motion.div>
  );
}
