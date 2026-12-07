'use client';
import { motion } from 'framer-motion';
import { EASE_EXPO } from '@/lib/motion';
import { formatClock } from '@/lib/puzzles';
import type { WoodpeckerCycle } from '@/store/puzzleStore';

const CHART_HEIGHT = 120;
const MAX_BARS = 12;

/** Hairline bar chart of cycle times. The fastest cycle is drawn in the accent colour. */
export function CycleChart({ cycles }: { cycles: WoodpeckerCycle[] }) {
  const shown = cycles.slice(-MAX_BARS);
  const slowest = Math.max(...shown.map((c) => c.timeSecs), 1);
  const best = Math.min(...cycles.map((c) => c.timeSecs));
  return (
    <ol className="flex items-end gap-3 border-b border-ink-line" style={{ height: CHART_HEIGHT + 44 }} aria-label="Cycle times">
      {shown.map((c, i) => (
        <li key={c.n} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2" style={{ maxWidth: 72 }}>
          <span className="tnum font-mono text-[12px] text-bone-dim">{formatClock(c.timeSecs)}</span>
          <motion.span
            className={`block w-full origin-bottom ${c.timeSecs === best ? 'bg-primary' : 'bg-ink-line-strong'}`}
            style={{ height: CHART_HEIGHT }}
            initial={{ scaleY: 0 }}
            animate={{ scaleY: Math.max(0.04, c.timeSecs / slowest) }}
            transition={{ duration: 1, ease: EASE_EXPO, delay: i * 0.05 }}
          />
          <span className="eyebrow pb-2">#{c.n}</span>
        </li>
      ))}
    </ol>
  );
}
