'use client';

import { useEffect, useRef } from 'react';
import { ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from 'lucide-react';

export interface MoveEntry {
  san: string;
  fen: string;
  from: string;
  to: string;
}

interface MoveListProps {
  moves: MoveEntry[];
  cursor: number;           // index into moves[], -1 = start position
  opening?: string | null;
  onGoto: (idx: number) => void;
}

export function MoveList({ moves, cursor, opening, onGoto }: MoveListProps) {
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [cursor]);

  // Group into pairs: [[w, b?], ...]
  const pairs: { moveNum: number; w: MoveEntry; wIdx: number; b?: MoveEntry; bIdx?: number }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({ moveNum: i / 2 + 1, w: moves[i], wIdx: i, b: moves[i + 1], bIdx: i + 1 });
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Opening */}
      {opening && (
        <div className="px-3 py-2 border-b border-[#1f1f1f] shrink-0">
          <span className="text-[10px] text-[#e8400c] font-medium leading-tight line-clamp-2">{opening}</span>
        </div>
      )}

      {/* Move pairs */}
      <div className="flex-1 overflow-y-auto py-1">
        {pairs.length === 0 ? (
          <p className="px-3 py-4 text-[11px] text-zinc-700">No moves yet.</p>
        ) : (
          pairs.map(({ moveNum, w, wIdx, b, bIdx }) => (
            <div key={moveNum} className="flex items-center text-xs hover:bg-[#111] transition-colors">
              <span className="w-8 shrink-0 px-2 py-1.5 font-mono text-[10px] text-zinc-700 select-none">
                {moveNum}.
              </span>
              <button
                ref={cursor === wIdx ? activeRef : undefined}
                onClick={() => onGoto(wIdx)}
                className={`flex-1 px-2 py-1.5 text-left font-mono text-[11px] transition-colors rounded-sm ${
                  cursor === wIdx
                    ? 'bg-[#e8400c]/20 text-[#e8400c] font-bold'
                    : 'text-zinc-300 hover:text-zinc-100'
                }`}
              >
                {w.san}
              </button>
              {b ? (
                <button
                  ref={cursor === bIdx ? activeRef : undefined}
                  onClick={() => onGoto(bIdx!)}
                  className={`flex-1 px-2 py-1.5 text-left font-mono text-[11px] transition-colors rounded-sm ${
                    cursor === bIdx
                      ? 'bg-[#e8400c]/20 text-[#e8400c] font-bold'
                      : 'text-zinc-300 hover:text-zinc-100'
                  }`}
                >
                  {b.san}
                </button>
              ) : (
                <div className="flex-1" />
              )}
            </div>
          ))
        )}
      </div>

      {/* Navigation controls */}
      <div className="shrink-0 border-t border-[#1f1f1f] px-1 py-1.5 flex items-center gap-0.5">
        {[
          { icon: ChevronsLeft,  label: 'First', action: () => onGoto(-1) },
          { icon: ChevronLeft,   label: 'Prev',  action: () => onGoto(Math.max(-1, cursor - 1)) },
          { icon: ChevronRight,  label: 'Next',  action: () => onGoto(Math.min(moves.length - 1, cursor + 1)) },
          { icon: ChevronsRight, label: 'Last',  action: () => onGoto(moves.length - 1) },
        ].map(({ icon: Icon, label, action }) => (
          <button
            key={label}
            title={label}
            onClick={action}
            className="flex-1 h-7 flex items-center justify-center text-zinc-600 hover:text-zinc-100 hover:bg-[#161616] transition-colors rounded"
          >
            <Icon size={13} strokeWidth={1.75} />
          </button>
        ))}
      </div>
    </div>
  );
}
