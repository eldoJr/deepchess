'use client';
import { Loader2, ScanSearch, X } from 'lucide-react';
import { Button, Meter } from '@/components/ui';
import { MOVE_CLASS_META, type Color } from '@/lib/chess';
import type { CountedClass, ReviewResult } from './review';

interface ReviewPanelProps {
  canReview: boolean;
  running: boolean;
  done: number;
  total: number;
  failed: boolean;
  result: ReviewResult | null;
  /** False when the board line has changed since the review ran. */
  current: boolean;
  engineReady: boolean;
  onStart: () => void;
  onCancel: () => void;
}

/** "Inaccuracy" -> "Inaccuracies", "Mistake" -> "Mistakes". */
const plural = (word: string): string => (word.endsWith('y') ? `${word.slice(0, -1)}ies` : `${word}s`);

const ROWS: readonly CountedClass[] = ['inaccuracy', 'mistake', 'blunder'];
const SIDES: readonly { side: Color; label: string }[] = [
  { side: 'white', label: 'White' },
  { side: 'black', label: 'Black' },
];

export function ReviewPanel({ canReview, running, done, total, failed, result, current, engineReady, onStart, onCancel }: ReviewPanelProps) {
  if (running) {
    return (
      <div className="flex flex-col gap-3" role="status" aria-live="polite">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[13px] text-bone-dim">
            <Loader2 size={14} strokeWidth={1.75} className="animate-spin" />
            Position <span className="tnum font-mono">{done}</span> of <span className="tnum font-mono">{total}</span>
          </span>
          <Button size="sm" variant="ghost" icon={<X size={14} strokeWidth={1.75} />} onClick={onCancel}>
            Cancel
          </Button>
        </div>
        <Meter value={total ? done / total : 0} label="Review progress" />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      {result && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-[auto_1fr_1fr] items-baseline gap-x-6 gap-y-2">
            <span />
            {SIDES.map(({ side, label }) => (
              <span key={side} className="eyebrow">
                {label}
              </span>
            ))}
            <span className="eyebrow">Accuracy</span>
            {SIDES.map(({ side }) => (
              <span key={side} className="display tnum text-[34px] text-bone">
                {result.accuracy[side] === null ? '\u2014' : result.accuracy[side]?.toFixed(1)}
              </span>
            ))}
            {ROWS.map((row) => (
              <div key={row} className="contents">
                <span className={`text-[13px] ${MOVE_CLASS_META[row].tone}`}>{plural(MOVE_CLASS_META[row].label)}</span>
                {SIDES.map(({ side }) => (
                  <span key={side} className="tnum font-mono text-[14px] text-bone-dim">
                    {result.counts[side][row]}
                  </span>
                ))}
              </div>
            ))}
          </div>
          {!current && <p className="text-[12.5px] text-warn">The line has changed since this review. Run it again to refresh.</p>}
        </div>
      )}
      {failed && (
        <p role="alert" className="text-[13px] text-bad">
          The review stopped before it finished. Try again.
        </p>
      )}
      <Button variant={result ? 'secondary' : 'primary'} icon={<ScanSearch size={15} strokeWidth={1.75} />} onClick={onStart} disabled={!canReview || !engineReady}>
        {result ? 'Review again' : 'Review game'}
      </Button>
      {!result && (
        <p className="text-[12.5px] leading-relaxed text-bone-faint">
          {canReview ? 'Every move is evaluated at depth 12, graded, and scored per side.' : 'Play or load some moves to review them.'}
        </p>
      )}
    </div>
  );
}
