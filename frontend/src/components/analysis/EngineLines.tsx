'use client';
import { useMemo } from 'react';
import { formatLine, formatScore, pvToSan } from '@/lib/chess';
import type { EngineLine } from '@/lib/engine/engine';
import { Skeleton } from '@/components/ui';
import { MULTIPV } from './useLiveEngine';

interface EngineLinesProps {
  fen: string;
  lines: readonly EngineLine[];
  enabled: boolean;
  ready: boolean;
  searching: boolean;
  /** Set when the position has no legal moves, e.g. "Checkmate". */
  gameOver: string | null;
  onPlay: (uci: string) => void;
}

/** MultiPV lines in SAN. Clicking a line plays its first move. */
export function EngineLines({ fen, lines, enabled, ready, searching, gameOver, onPlay }: EngineLinesProps) {
  const rows = useMemo(() => lines.map((l) => ({ line: l, text: formatLine(fen, pvToSan(fen, l.pv, 9)) })), [fen, lines]);

  if (gameOver) return <p className="display-serif py-3 text-[22px] text-bone-dim">{gameOver}.</p>;
  if (!enabled) return <p className="py-3 text-[13px] text-bone-faint">The engine is paused. Switch it on to see lines.</p>;
  if (!ready || (rows.length === 0 && searching)) {
    return (
      <div className="flex flex-col gap-3 py-2" role="status" aria-label="Engine is starting">
        {Array.from({ length: MULTIPV }, (_, i) => (
          <Skeleton key={i} className="h-5 w-full" />
        ))}
      </div>
    );
  }
  return (
    <ol className="flex flex-col">
      {rows.map(({ line, text }, i) => (
        <li key={line.rank} className="border-t border-ink-line first:border-t-0">
          <button
            type="button"
            onClick={() => line.pv[0] && onPlay(line.pv[0])}
            className="group flex w-full items-baseline gap-4 py-2.5 text-left transition-colors duration-400 ease-expo hover:bg-surface-hover"
            aria-label={`Play ${text.split(' ').slice(0, 2).join(' ')}, evaluation ${formatScore(line)}`}
          >
            <span className={`tnum w-14 shrink-0 font-mono text-[14px] ${i === 0 ? 'text-primary' : 'text-bone-dim'}`}>{formatScore(line)}</span>
            <span className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-bone-dim transition-colors duration-400 ease-expo group-hover:text-bone">
              {text}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
