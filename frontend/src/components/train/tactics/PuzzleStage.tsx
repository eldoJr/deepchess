'use client';
import { ResponsiveBoard } from '@/components/board/ResponsiveBoard';
import { START_FEN } from '@/lib/chess';
import type { PuzzleSolver } from './usePuzzleSolver';

/** The board for a puzzle solver: solver orientation, badge, error flash and hint marks. */
export function PuzzleStage({ solver }: { solver: PuzzleSolver }) {
  const side = solver.start?.solver ?? 'white';
  return (
    <ResponsiveBoard
      fen={solver.fen || START_FEN}
      orientation={side}
      movable={side}
      lastMove={solver.lastMove}
      isInteractive={solver.phase === 'playing'}
      onMove={solver.move}
      marks={solver.marks}
      feedback={solver.feedback}
      errorKey={solver.errorKey}
      max={680}
    />
  );
}

/** Hairline steps, one per move the solver must find. */
export function MoveSteps({ done, total }: { done: number; total: number }) {
  return (
    <div
      role="meter"
      aria-label="Moves found"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.min(done, total)}
      className="flex gap-1.5"
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-0.5 flex-1 transition-colors duration-600 ease-expo ${i < done ? 'bg-primary' : 'bg-ink-line-strong'}`}
        />
      ))}
    </div>
  );
}
