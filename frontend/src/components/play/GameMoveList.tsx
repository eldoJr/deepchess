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

  // Auto-scroll to latest / active move
  useEffect(() => {
    const el = activeRef.current ?? bottomRef.current;
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [moves.length, currentIndex]);

  function MoveCell({ san, idx }: { san: string; idx: number }) {
    const isActive  = currentIndex !== undefined ? idx === currentIndex : idx === latest;
    const badge     = moveBadge(san);
    const isCapture = san.includes('x');

    return (
      <button
        ref={isActive ? activeRef : undefined}
        onClick={() => onClickMove?.(idx)}
        className={`flex-1 flex items-center gap-1 px-2 py-1.5 font-mono text-xs text-left transition-colors
          ${isActive ? 'bg-[#1a1a1a] text-zinc-100' : 'text-zinc-400 hover:bg-[#141414] hover:text-zinc-200'}
          ${isCapture && !isActive ? 'text-zinc-300' : ''}`}
      >
        <span className="truncate">{san}</span>
        {badge && (
          <span className="text-[9px] font-bold shrink-0" style={{ color: badge.color }}>
            {badge.label}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      {pairs.length === 0 && (
        <p className="px-4 py-4 text-[10px] text-zinc-600 italic">Game not started</p>
      )}
      {pairs.map(({ n, w, wIdx, b, bIdx }) => (
        <div key={n} className="flex items-stretch border-b border-[#111] last:border-0">
          <span className="w-8 shrink-0 flex items-center justify-center font-mono text-[10px] text-zinc-700 bg-[#0d0d0d] border-r border-[#111]">
            {n}
          </span>
          <MoveCell san={w} idx={wIdx} />
          {b !== undefined && bIdx !== undefined
            ? <MoveCell san={b} idx={bIdx} />
            : <div className="flex-1" />
          }
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
});
