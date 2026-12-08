'use client';
import { useMemo, type MouseEvent } from 'react';
import { winChance, type Score } from '@/lib/chess';

interface EvalGraphProps {
  scores: readonly Score[];
  /** Current ply count (0 = start). */
  cursor: number;
  onSelect: (cursor: number) => void;
  /** Shorter chart, for layouts where the board needs the height. */
  compact?: boolean;
}

const W = 100;
const H = 40;

/** Hairline area chart of White's winning chances across the game. Click to jump. */
export function EvalGraph({ scores, cursor, onSelect, compact = false }: EvalGraphProps) {
  const last = Math.max(1, scores.length - 1);
  const { line, area } = useMemo(() => {
    const pts = scores.map((s, i) => `${((i / last) * W).toFixed(2)},${(H * (1 - winChance(s) / 100)).toFixed(2)}`);
    const path = `M${pts.join(' L')}`;
    return { line: path, area: `${path} L${W},${H} L0,${H} Z` };
  }, [scores, last]);

  const onClick = (e: MouseEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onSelect(Math.round(((e.clientX - box.left) / box.width) * last));
  };

  const x = (Math.min(cursor, last) / last) * W;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role="img"
      aria-label="Evaluation graph. Click to jump to a move."
      onClick={onClick}
      className={`block w-full cursor-pointer border-y border-ink-line ${compact ? 'h-14' : 'h-24'}`}
    >
      <path d={area} style={{ fill: 'rgb(var(--bone) / 0.1)' }} />
      <line x1={0} x2={W} y1={H / 2} y2={H / 2} strokeWidth={1} vectorEffect="non-scaling-stroke" strokeDasharray="2 3" style={{ stroke: 'rgb(var(--ink-line-strong))' }} />
      <path d={line} fill="none" strokeWidth={1.25} vectorEffect="non-scaling-stroke" style={{ stroke: 'rgb(var(--bone-dim))' }} />
      <line x1={x} x2={x} y1={0} y2={H} strokeWidth={1.5} vectorEffect="non-scaling-stroke" style={{ stroke: 'rgb(var(--primary))' }} />
    </svg>
  );
}
