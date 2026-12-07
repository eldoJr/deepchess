'use client';
import { useCallback, useEffect, useRef } from 'react';
import { Button, Kbd, Stat, Tag } from '@/components/ui';
import { formatClock, formatTheme, type Puzzle } from '@/lib/puzzles';
import { MoveSteps, PuzzleStage } from './PuzzleStage';
import { usePuzzleSolver, type SolveResult } from './usePuzzleSolver';

export interface SetPuzzleResult {
  solved: boolean;
  timeSecs: number;
}

interface SetSolverProps {
  puzzle: Puzzle;
  index: number;
  total: number;
  solvedSoFar: number;
  cycleSecs: number;
  cycleNumber: number;
  onDone: (result: SetPuzzleResult) => void;
}

const ADVANCE_SOLVED_MS = 700;
const ADVANCE_MISSED_MS = 1300;

/** One puzzle of a Woodpecker cycle: no hints, a wrong move is a miss, and it advances on its own. */
export function SetSolver({ puzzle, index, total, solvedSoFar, cycleSecs, cycleNumber, onDone }: SetSolverProps) {
  const finished = useRef(false);
  const timer = useRef<number | null>(null);

  const finish = useCallback(
    (result: SetPuzzleResult) => {
      if (finished.current) return;
      finished.current = true;
      onDone(result);
    },
    [onDone],
  );

  const onSettled = useCallback(
    (r: SolveResult) => {
      timer.current = window.setTimeout(
        () => finish({ solved: r.solved, timeSecs: r.timeSecs }),
        r.solved ? ADVANCE_SOLVED_MS : ADVANCE_MISSED_MS,
      );
    },
    [finish],
  );

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const solver = usePuzzleSolver(puzzle, { onSettled, allowHints: false });
  const { phase } = solver;
  const canSkip = phase === 'playing' || phase === 'opponent' || phase === 'wrong';

  const skip = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    finish({ solved: false, timeSecs: solver.elapsedSecs });
  }, [finish, solver.elapsedSecs]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === 's' && canSkip) skip();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canSkip, skip]);

  const side = solver.start?.solver === 'black' ? 'Black' : 'White';
  const title =
    phase === 'wrong' ? 'Missed' : phase === 'solved' ? 'Solved' : phase === 'intro' ? 'Setting up' : `${side} to move`;

  return (
    <div className="grid items-start gap-14 xl:grid-cols-[minmax(0,680px)_360px]">
      <PuzzleStage solver={solver} />
      <aside className="flex flex-col gap-8">
        <div role="status" aria-live="polite" className="border-b border-ink-line pb-6">
          <div className="flex items-baseline justify-between">
            <span className="eyebrow">
              Cycle {cycleNumber} · {index + 1} of {total}
            </span>
            <span className="tnum font-mono text-[15px] text-bone-dim" aria-label="Time on this puzzle">
              {formatClock(solver.elapsedSecs)}
            </span>
          </div>
          <p className={`display mt-4 text-[34px] ${phase === 'wrong' ? 'text-bad' : phase === 'solved' ? 'text-good' : 'text-bone'}`}>
            {title}
          </p>
          <p className="mt-2 text-[14px] text-bone-faint">
            {phase === 'wrong' ? 'Counted as a miss. Moving on.' : 'No hints in a cycle. Find it cold.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Tag tone="primary">{puzzle.rating}</Tag>
          {puzzle.themes.slice(0, 4).map((t) => (
            <Tag key={t}>{formatTheme(t)}</Tag>
          ))}
        </div>

        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <span className="eyebrow">Moves to find</span>
            <span className="tnum font-mono text-[12px] text-bone-faint">
              {Math.min(solver.step, solver.total)} / {solver.total}
            </span>
          </div>
          <MoveSteps done={solver.step} total={solver.total} />
        </div>

        <div className="grid grid-cols-2 divide-x divide-ink-line border-y border-ink-line py-6 [&>*]:px-6 [&>*:first-child]:pl-0">
          <Stat label="Cycle time" value={formatClock(cycleSecs)} size="md" />
          <Stat label="Solved" value={`${solvedSoFar} / ${index}`} size="md" />
        </div>

        <Button onClick={skip} disabled={!canSkip}>
          Skip as a miss <Kbd>S</Kbd>
        </Button>
      </aside>
    </div>
  );
}
