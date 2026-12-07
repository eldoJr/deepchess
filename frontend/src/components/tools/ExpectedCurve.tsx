'use client';
import { motion } from 'framer-motion';
import { SPRING_UI } from '@/lib/motion';

interface ExpectedCurveProps {
  /** Your rating minus the opponent's. */
  diff: number;
}

const W = 600;
const H = 200;
const RANGE = 800;
const PAD = 8;

const expectedAt = (d: number) => 1 / (1 + Math.pow(10, -d / 400));
const px = (d: number) => PAD + ((d + RANGE) / (2 * RANGE)) * (W - 2 * PAD);
const py = (e: number) => PAD + (1 - e) * (H - 2 * PAD);

const PATH = Array.from({ length: 81 }, (_, i) => {
  const d = -RANGE + (i * 2 * RANGE) / 80;
  return `${i === 0 ? 'M' : 'L'}${px(d).toFixed(1)},${py(expectedAt(d)).toFixed(1)}`;
}).join(' ');

/** Expected score against rating difference, with a marker at the current matchup. */
export function ExpectedCurve({ diff }: ExpectedCurveProps) {
  const clamped = Math.max(-RANGE, Math.min(RANGE, diff));
  const x = px(clamped);
  const y = py(expectedAt(clamped));
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full overflow-visible" role="img" aria-label="Expected score versus rating difference">
        <line x1={PAD} x2={W - PAD} y1={H / 2} y2={H / 2} strokeDasharray="2 4" style={{ stroke: 'rgb(var(--ink-line-strong))' }} />
        <line x1={W / 2} x2={W / 2} y1={PAD} y2={H - PAD} strokeDasharray="2 4" style={{ stroke: 'rgb(var(--ink-line-strong))' }} />
        <path d={PATH} fill="none" strokeWidth={1.5} style={{ stroke: 'rgb(var(--bone-dim))' }} />
        <motion.line y1={PAD} y2={H - PAD} initial={false} animate={{ x1: x, x2: x }} transition={SPRING_UI} strokeWidth={1} style={{ stroke: 'rgb(var(--primary) / 0.5)' }} />
        <motion.circle r={6} initial={false} animate={{ cx: x, cy: y }} transition={SPRING_UI} style={{ fill: 'rgb(var(--primary))' }} />
      </svg>
      <figcaption className="mt-3 flex justify-between">
        <span className="eyebrow">&minus;{RANGE}</span>
        <span className="eyebrow">Rating difference</span>
        <span className="eyebrow">+{RANGE}</span>
      </figcaption>
    </figure>
  );
}
