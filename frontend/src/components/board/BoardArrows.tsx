'use client';

import { memo } from 'react';

export interface Arrow {
  from: string;
  to: string;
  color: string;
}
export interface Highlight {
  square: string;
  color: string;
}

interface Props {
  arrows: Arrow[];
  highlights: Highlight[];
  draftArrow: Arrow | null;
  files: readonly string[];
  ranks: readonly string[];
  sqSize: number;
  boardSize: number;
}

function center(sq: string, files: readonly string[], ranks: readonly string[], size: number) {
  return { x: files.indexOf(sq[0]) * size + size / 2, y: ranks.indexOf(sq[1]) * size + size / 2 };
}

function arrowGeometry(
  from: string,
  to: string,
  files: readonly string[],
  ranks: readonly string[],
  size: number,
) {
  const s = center(from, files, ranks, size);
  const e = center(to, files, ranks, size);
  const dx = e.x - s.x;
  const dy = e.y - s.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const half = size * 0.13;
  const headLen = size * 0.4;
  const headHalf = size * 0.26;
  const tip = { x: e.x - ux * size * 0.08, y: e.y - uy * size * 0.08 };
  const base = { x: tip.x - ux * headLen, y: tip.y - uy * headLen };
  const px = -uy;
  const py = ux;
  const shaft = `M ${s.x + px * half} ${s.y + py * half} L ${base.x + px * half} ${base.y + py * half} L ${base.x - px * half} ${base.y - py * half} L ${s.x - px * half} ${s.y - py * half} Z`;
  const head = `M ${tip.x} ${tip.y} L ${base.x + px * headHalf} ${base.y + py * headHalf} L ${base.x - px * headHalf} ${base.y - py * headHalf} Z`;
  return { shaft, head };
}

/** User-drawn arrows and square marks (right-click gestures). */
export const BoardArrows = memo(function BoardArrows({
  arrows,
  highlights,
  draftArrow,
  files,
  ranks,
  sqSize,
  boardSize,
}: Props) {
  const all = draftArrow ? [...arrows, draftArrow] : arrows;
  const seen = new Set<string>();
  return (
    <svg
      className="pointer-events-none absolute inset-0"
      width={boardSize}
      height={boardSize}
      style={{ zIndex: 25 }}
      aria-hidden="true"
    >
      {highlights.map((h) => (
        <rect
          key={`hl-${h.square}`}
          x={files.indexOf(h.square[0]) * sqSize}
          y={ranks.indexOf(h.square[1]) * sqSize}
          width={sqSize}
          height={sqSize}
          fill={h.color}
          fillOpacity={0.45}
        />
      ))}
      {all.map((a, i) => {
        if (a.from === a.to) return null;
        const isDraft = draftArrow !== null && i === all.length - 1;
        // The same move can arrive twice (e.g. two engine lines sharing a first move, or an engine
        // arrow plus one the user drew). Draw it once; the first occurrence wins.
        const key = `arrow-${a.from}-${a.to}-${isDraft ? 'draft' : 'set'}`;
        if (seen.has(key)) return null;
        seen.add(key);
        const { shaft, head } = arrowGeometry(a.from, a.to, files, ranks, sqSize);
        return (
          <g key={key} opacity={isDraft ? 0.5 : 0.85}>
            <path d={shaft} fill={a.color} />
            <path d={head} fill={a.color} />
          </g>
        );
      })}
    </svg>
  );
});
