'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Copy, ExternalLink, Eye, Lightbulb, RotateCcw } from 'lucide-react';
import { Button, EmptyState, Kbd, Skeleton, Stat, StatStrip, Tag } from '@/components/ui';
import { apiClient } from '@/lib/api/client';
import { turnOf } from '@/lib/chess';
import { fetchPuzzle, formatClock, formatTheme, lichessUrl, type Puzzle, type PuzzleSource } from '@/lib/puzzles';
import { usePuzzleStore, useStoreReady } from '@/store/puzzleStore';
import { CoachHint } from './CoachHint';
import { MoveSteps, PuzzleStage } from './PuzzleStage';
import { usePuzzleSolver, type SolveResult, type SolverPhase } from './usePuzzleSolver';

const COUNTDOWN_SECS = 3;

function statusLine(phase: SolverPhase, side: string): { title: string; note: string } {
  switch (phase) {
    case 'intro':
      return { title: 'Setting up', note: 'The opponent makes the first move.' };
    case 'opponent':
      return { title: 'Opponent replies', note: 'Stay on the idea.' };
    case 'wrong':
      return { title: 'Not that one', note: 'Retry from the start, or look at the solution.' };
    case 'solved':
      return { title: 'Solved', note: 'Clean finish.' };
    case 'revealed':
      return { title: 'Solution', note: 'Replaying the full line.' };
    default:
      return { title: `${side} to move`, note: 'Find the best continuation.' };
  }
}

function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName);
}

function TrainerSkeleton() {
  return (
    <div className="grid items-start gap-14 xl:grid-cols-[minmax(0,680px)_360px]" aria-busy="true" aria-label="Loading puzzle">
      <Skeleton className="aspect-square w-full max-w-[680px]" />
      <div className="flex flex-col gap-8">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}

export function PuzzleTrainer({ initial }: { initial: PuzzleSource }) {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [session, setSession] = useState({ solved: 0, attempted: 0 });
  const [countdown, setCountdown] = useState<number | null>(null);
  const [autoCancelled, setAutoCancelled] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(false);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const lastSource = useRef<PuzzleSource>(initial);

  const ready = useStoreReady();
  const rating = usePuzzleStore((s) => s.rating);
  const streak = usePuzzleStore((s) => s.streak);
  const recordAttempt = usePuzzleStore((s) => s.recordAttempt);

  const load = useCallback(async (source: PuzzleSource) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    lastSource.current = source;
    setPuzzle(null);
    setLoadState('loading');
    setAutoCancelled(false);
    setHintDismissed(false);
    try {
      const p = await fetchPuzzle(source, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setPuzzle(p);
      setLoadState('ready');
    } catch (e) {
      if (ctrl.signal.aborted) return;
      setErrorMsg(e instanceof Error ? e.message : 'Could not load the puzzle.');
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    void load(initial);
    return () => abortRef.current?.abort();
  }, [initial, load]);

  const onSettled = useCallback(
    (r: SolveResult) => {
      if (!puzzle) return;
      recordAttempt({ puzzle, ...r });
      setSession((s) => ({ solved: s.solved + (r.solved ? 1 : 0), attempted: s.attempted + 1 }));
      apiClient.post('/puzzles/attempt', { puzzleId: puzzle.id, solved: r.solved, timeSecs: r.timeSecs }).catch(() => undefined);
    },
    [puzzle, recordAttempt],
  );

  const solver = usePuzzleSolver(puzzle, { onSettled });
  const { phase } = solver;

  const next = useCallback(() => void load({ kind: 'next' }), [load]);

  useEffect(() => {
    if (phase !== 'solved' || autoCancelled) {
      setCountdown(null);
      return undefined;
    }
    setCountdown(COUNTDOWN_SECS);
    const id = window.setInterval(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => window.clearInterval(id);
  }, [phase, autoCancelled]);

  useEffect(() => {
    if (countdown === 0) next();
  }, [countdown, next]);

  const retry = useCallback(() => {
    setAutoCancelled(false);
    solver.retry();
  }, [solver]);

  const hint = useCallback(() => {
    setHintDismissed(false);
    solver.hint();
  }, [solver]);

  const reveal = useCallback(() => {
    setAutoCancelled(true);
    solver.reveal();
  }, [solver]);

  const copyFen = useCallback(() => {
    if (!solver.fen) return;
    navigator.clipboard
      .writeText(solver.fen)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => undefined);
  }, [solver.fen]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === 'n') next();
      else if (key === 'r') retry();
      else if (key === 'h') hint();
      else if (key === 's') reveal();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, retry, hint, reveal]);

  if (loadState === 'error') {
    const retrySource = lastSource.current;
    return (
      <EmptyState
        title="The puzzle did not arrive."
        body={errorMsg}
        actions={
          <>
            <Button variant="primary" onClick={() => void load(retrySource)}>
              Try again
            </Button>
            {retrySource.kind !== 'next' && (
              <Button onClick={next}>Random puzzle</Button>
            )}
          </>
        }
      />
    );
  }

  if (loadState === 'loading' || !puzzle) return <TrainerSkeleton />;

  const side = turnOf(solver.start?.fen ?? puzzle.fen) === 'white' ? 'White' : 'Black';
  const status = statusLine(phase, side);
  const finished = phase === 'solved' || phase === 'revealed';
  const accuracy = session.attempted > 0 ? Math.round((session.solved / session.attempted) * 100) : null;

  return (
    <div className="grid items-start gap-14 xl:grid-cols-[minmax(0,680px)_360px]">
      <PuzzleStage solver={solver} />

      <aside className="flex flex-col gap-8">
        <div role="status" aria-live="polite" className="border-b border-ink-line pb-6">
          <div className="flex items-baseline justify-between">
            <span className="eyebrow">Puzzle {puzzle.id}</span>
            <span className="tnum font-mono text-[15px] text-bone-dim" aria-label="Time on this puzzle">
              {formatClock(solver.elapsedSecs)}
            </span>
          </div>
          <p
            className={`display mt-4 text-[34px] ${phase === 'wrong' ? 'text-bad' : phase === 'solved' ? 'text-good' : 'text-bone'}`}
          >
            {status.title}
          </p>
          <p className="mt-2 text-[14px] text-bone-faint">{status.note}</p>
          {countdown !== null && countdown > 0 && (
            <div className="mt-4 flex items-center justify-between border-t border-ink-line pt-4">
              <span className="text-[13px] text-bone-dim">
                Next puzzle in <span className="tnum font-mono text-bone">{countdown}</span>
              </span>
              <Button size="sm" variant="ghost" onClick={() => setAutoCancelled(true)}>
                Stay here
              </Button>
            </div>
          )}
        </div>

        <div className="flex items-end justify-between">
          <Stat label="Puzzle rating" value={puzzle.rating} size="md" />
          <div className="flex max-w-[190px] flex-wrap justify-end gap-1.5">
            {puzzle.themes.slice(0, 5).map((t) => (
              <Tag key={t}>{formatTheme(t)}</Tag>
            ))}
          </div>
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

        {solver.hintLevel >= 1 && !hintDismissed && <CoachHint fen={solver.hintFen} onClose={() => setHintDismissed(true)} />}

        <div className="flex flex-col gap-2">
          <Button variant={finished || phase === 'wrong' ? 'primary' : 'secondary'} size="lg" onClick={next} trailing={<ArrowRight size={16} strokeWidth={1.5} />}>
            Next puzzle <Kbd>N</Kbd>
          </Button>
          <div className="grid grid-cols-3 gap-2">
            <Button onClick={retry} disabled={phase === 'intro'} icon={<RotateCcw size={14} strokeWidth={1.5} />} aria-label="Retry">
              Retry
            </Button>
            <Button onClick={hint} disabled={phase !== 'playing' || solver.hintLevel >= 2} icon={<Lightbulb size={14} strokeWidth={1.5} />} aria-label="Hint">
              Hint
            </Button>
            <Button onClick={reveal} disabled={phase === 'intro' || phase === 'revealed'} icon={<Eye size={14} strokeWidth={1.5} />} aria-label="Show solution">
              Solve
            </Button>
          </div>
          <p className="eyebrow mt-1">
            <Kbd>R</Kbd> retry · <Kbd>H</Kbd> hint · <Kbd>S</Kbd> solution
          </p>
        </div>

        <div className="flex flex-col gap-6">
          <StatStrip>
            <Stat label="Solved" value={session.solved} size="md" />
            <Stat label="Accuracy" value={accuracy === null ? '—' : `${accuracy}%`} size="md" />
          </StatStrip>
          <StatStrip>
            <Stat label="Streak" value={streak} size="md" loading={!ready} />
            <Stat label="Your rating" value={rating} size="md" loading={!ready} />
          </StatStrip>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-ink-line pt-5">
          <Button size="sm" variant="ghost" onClick={copyFen} icon={<Copy size={14} strokeWidth={1.5} />}>
            {copied ? 'Copied' : 'Copy FEN'}
          </Button>
          <a
            href={lichessUrl(puzzle.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-2 px-3 text-[12px] font-medium text-bone-dim transition-colors duration-400 ease-expo hover:bg-surface-hover hover:text-bone"
          >
            <ExternalLink size={14} strokeWidth={1.5} />
            Open on lichess
          </a>
        </div>
      </aside>
    </div>
  );
}
