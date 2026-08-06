'use client';

import { ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from 'lucide-react';

const MOCK_MOVES = [
  { san: 'e4', color: 'w' }, { san: 'e5', color: 'b' },
  { san: 'Nf3', color: 'w' }, { san: 'Nc6', color: 'b' },
  { san: 'Bb5', color: 'w' }, { san: 'a6', color: 'b' },
  { san: 'Ba4', color: 'w' }, { san: 'Nf6', color: 'b' },
  { san: 'O-O', color: 'w' }, { san: 'Be7', color: 'b' },
  { san: 'Re1', color: 'w' }, { san: 'b5', color: 'b' },
  { san: 'Bb3', color: 'w' }, { san: 'd6', color: 'b' },
];

const CONTROLS = [
  { icon: ChevronsLeft,  label: 'First' },
  { icon: ChevronLeft,   label: 'Prev'  },
  { icon: ChevronRight,  label: 'Next'  },
  { icon: ChevronsRight, label: 'Last'  },
];

export function MoveList() {
  const pairs: { move: number; w: string; b?: string }[] = [];
  for (let i = 0; i < MOCK_MOVES.length; i += 2) {
    pairs.push({ move: i / 2 + 1, w: MOCK_MOVES[i].san, b: MOCK_MOVES[i + 1]?.san });
  }

  return (
    <div className="flex-1 overflow-y-auto flex flex-col min-h-0">
      {/* Opening tag */}
      <div className="px-4 py-2 border-b border-surface-border shrink-0">
        <span className="text-[10px] text-[#e8400c] font-medium">Ruy Lopez — Morphy Defense</span>
      </div>

      <div className="py-1 flex-1 overflow-y-auto">
        {pairs.map(({ move, w, b }) => (
          <div key={move} className="flex items-center text-xs hover:bg-surface-hover transition-colors">
            <span className="w-8 shrink-0 px-2 py-1.5 font-mono text-zinc-600 text-[10px]">{move}.</span>
            <button className="flex-1 px-2 py-1.5 text-left font-mono text-zinc-300 hover:text-zinc-100 transition-colors">
              {w}
            </button>
            {b && (
              <button className="flex-1 px-2 py-1.5 text-left font-mono text-zinc-300 hover:text-zinc-100 transition-colors">
                {b}
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="shrink-0 border-t border-surface-border bg-surface px-1 py-1.5 flex items-center gap-0.5">
        {CONTROLS.map(({ icon: Icon, label }) => (
          <button
            key={label}
            title={label}
            className="flex-1 h-7 flex items-center justify-center text-zinc-600 hover:text-zinc-100 hover:bg-surface-hover transition-colors"
          >
            <Icon size={13} strokeWidth={1.75} />
          </button>
        ))}
      </div>
    </div>
  );
}
