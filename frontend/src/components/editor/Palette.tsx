'use client';
import { motion } from 'framer-motion';
import { Eraser, Hand } from 'lucide-react';
import { Kbd } from '@/components/ui';
import { SPRING_UI } from '@/lib/motion';
import type { EditorTool } from './EditorBoard';

interface PaletteProps {
  tool: EditorTool;
  onChange: (tool: EditorTool) => void;
}

export const PALETTE_ORDER = ['K', 'Q', 'R', 'B', 'N', 'P'] as const;
const NAMES: Record<(typeof PALETTE_ORDER)[number], string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };

interface CellProps {
  active: boolean;
  label: string;
  onClick: () => void;
  draggableCode?: string;
  children: React.ReactNode;
}

function Cell({ active, label, onClick, draggableCode, children }: CellProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      title={label}
      onClick={onClick}
      draggable={draggableCode !== undefined}
      onDragStart={(e) => draggableCode && e.dataTransfer.setData('text/plain', draggableCode)}
      className={`relative flex h-14 w-14 items-center justify-center border transition-colors duration-400 ease-expo ${
        active ? 'border-transparent' : 'border-ink-line hover:border-ink-line-strong hover:bg-surface-hover'
      }`}
    >
      {active && <motion.span layoutId="palette-active" className="absolute inset-0 border border-primary bg-primary/10" transition={SPRING_UI} />}
      <span className="relative flex items-center justify-center text-bone-dim">{children}</span>
    </button>
  );
}

/** Piece palette. Click to select a tool, or drag a piece straight onto the board. */
export function Palette({ tool, onChange }: PaletteProps) {
  return (
    <div className="flex flex-col gap-5">
      {(['w', 'b'] as const).map((side) => (
        <div key={side} className="flex flex-col gap-2">
          <span className="eyebrow">{side === 'w' ? 'White' : 'Black'}</span>
          <div className="flex flex-wrap gap-1">
            {PALETTE_ORDER.map((p, i) => {
              const code = `${side}${p}`;
              return (
                <div key={code} className="flex flex-col items-center gap-1">
                  <Cell active={tool === code} label={`${side === 'w' ? 'White' : 'Black'} ${NAMES[p]}`} onClick={() => onChange(code)} draggableCode={code}>
                    <img src={`/pieces/${code}.svg`} alt="" draggable={false} width={40} height={40} />
                  </Cell>
                  <Kbd>{side === 'w' ? i + 1 : `\u21e7${i + 1}`}</Kbd>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="flex gap-1 border-t border-ink-line pt-5">
        <div className="flex flex-col items-center gap-1">
          <Cell active={tool === 'hand'} label="Move pieces" onClick={() => onChange('hand')}>
            <Hand size={20} strokeWidth={1.5} />
          </Cell>
          <Kbd>Esc</Kbd>
        </div>
        <div className="flex flex-col items-center gap-1">
          <Cell active={tool === 'erase'} label="Eraser" onClick={() => onChange('erase')}>
            <Eraser size={20} strokeWidth={1.5} />
          </Cell>
          <Kbd>E</Kbd>
        </div>
      </div>
    </div>
  );
}
