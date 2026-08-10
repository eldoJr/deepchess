'use client';

import { useEffect, useRef, memo } from 'react';

interface Props {
  moves: string[];
  currentIndex?: number;
  onClickMove?: (index: number) => void;
}

function moveBadge(san: string): { label: string; color: string } | null {
  if (san.includes('#')) return { label: '#', color: '#dc2626' };
  if (san.includes('+')) return { label: '+', color: '#f59e0b' };
  if (san.includes('=')) return { label: '♛', color: '#8b5cf6' };
  if (san === 'O-O-O' || san === 'O-O') return { label: '⊞', color: '#3b82f6' };
  if (san.includes('x')) return { label: '×', color: '#e8400c' };
  return null;
}

export const GameMoveList = memo(function GameMoveList({ moves, currentIndex, onClickMove }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  const pairs: { n: number; w: string; wIdx: number; b?: string; bIdx?: number }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({ n: i / 2 + 1, w: moves[i], wIdx: i, b: moves[i + 1], bIdx: i + 1 });
  }

  const latest = moves.length - 1;

  useEffect(() => {
    const el = activeRef.current ?? bottomRef.current;
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [moves.length, currentIndex]);

  function MoveCell({ san, idx, side }: { san: string; idx: number; side: 'w' | 'b' }) {
    const isActive  = currentIndex !== undefined ? idx === currentIndex : idx === latest;
    const badge     = moveBadge(san);
    const isCapture = san.includes('x');

    return (
      <button
        ref={isActive ? activeRef : undefined}
        onClick={() => onClickMove?.(idx)}
        className={`relative flex-1 flex items-center gap-1.5 px-2.5 py-[7px] font-mono text-[11px] text-left transition-all duration-100
          ${isActive
            ? 'text-zinc-50 bg-[#1c1c1c]'
            : 'text-zinc-500 hover:bg-[#151515] hover:text-zinc-300'
          }
          ${isCapture && !isActive ? 'text-zinc-400' : ''}
          ${side === 'b' ? 'border-l border-[#1a1a1a]' : ''}`}
      >
        {/* Active indicator bar */}
        {isActive && (
          <span className="absolute left-0 top-[4px] bottom-[4px] w-[2px] bg-[#e8400c]" />
        )}
        <span className="truncate">{san}</span>
        {badge && (
          <span className="text-[8px] font-bold shrink-0 opacity-80" style={{ color: badge.color }}>
            {badge.label}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      {pairs.length === 0 && (
        <div className="px-4 py-6 flex flex-col items-center gap-2">
          <span className="text-zinc-700 text-[10px] italic">No moves yet</span>
        </div>
      )}
      {pairs.map(({ n, w, wIdx, b, bIdx }) => (
        <div key={n}
          className="flex items-stretch border-b border-[#141414] last:border-0 group hover:bg-[#0f0f0f] transition-colors duration-75"
        >
          <span className="w-7 shrink-0 flex items-center justify-center font-mono text-[9px] text-zinc-700 bg-[#0a0a0a] border-r border-[#141414]">
            {n}
          </span>
          <MoveCell san={w} idx={wIdx} side="w" />
          {b !== undefined && bIdx !== undefined
            ? <MoveCell san={b} idx={bIdx} side="b" />
            : <div className="flex-1 border-l border-[#1a1a1a]" />
          }
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
});
