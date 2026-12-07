'use client';
import { motion } from 'framer-motion';
import { EASE_EXPO } from '@/lib/motion';

interface SparklineProps {
  /** Values in pawns from the user's point of view. */
  values: readonly number[];
  /** Pawn range shown vertically (values are clamped to ±range). */
  range?: number;
  width?: number;
  height?: number;
  /** Horizontal reference lines in pawns. */
  guides?: readonly number[];
  label: string;
}

/** Tiny hairline trend of the advantage. */
export function Sparkline({ values, range = 5, width = 280, height = 56, guides = [], label }: SparklineProps) {
  const y = (v: number) => height / 2 - (Math.max(-range, Math.min(range, v)) / range) * (height / 2 - 2);
  const step = values.length > 1 ? width / (values.length - 1) : width;
  const points = values.map((v, i) => `${(i * step).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const lastValue = values[values.length - 1];
  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block overflow-visible">
      <line x1={0} x2={width} y1={y(0)} y2={y(0)} stroke="rgb(var(--ink-line-strong))" strokeWidth={1} />
      {guides.map((g) => (
        <line
          key={g}
          x1={0}
          x2={width}
          y1={y(g)}
          y2={y(g)}
          stroke="rgb(var(--ink-line-strong) / 0.5)"
          strokeWidth={1}
          strokeDasharray="2 4"
        />
      ))}
      {values.length > 1 && (
        <motion.polyline
          points={points}
          fill="none"
          stroke="rgb(var(--primary))"
          strokeWidth={1.25}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, ease: EASE_EXPO }}
        />
      )}
      {lastValue !== undefined && <circle cx={(values.length - 1) * step} cy={y(lastValue)} r={2.5} fill="rgb(var(--primary))" />}
    </svg>
  );
}
