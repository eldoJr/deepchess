'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, ButtonLink, EmptyState, IndexList, IndexRow, Meter, Page, PageHeader, Reveal, Section, Segmented, Skeleton, Stat, StatStrip, type SegmentedOption } from '@/components/ui';
import { CycleChart } from '@/components/train/tactics/CycleChart';
import { SetSolver, type SetPuzzleResult } from '@/components/train/tactics/SetSolver';
import { fetchPuzzle, formatClock, type Puzzle } from '@/lib/puzzles';
import { usePuzzleStore, useStoreReady, type WoodpeckerSet } from '@/store/puzzleStore';

type SetSize = '10' | '20' | '30';

const SIZE_OPTIONS: readonly SegmentedOption<SetSize>[] = [
  { value: '10', label: '10 puzzles' },
  { value: '20', label: '20 puzzles' },
  { value: '30', label: '30 puzzles' },
];

const MAX_FAILURES = 4;
const MIN_PARTIAL = 3;

interface BuildState {
  done: number;
  total: number;
  error: string | null;
  partial: Puzzle[];
}

type Run =
  | { phase: 'solving'; setId: string; cycle: number; index: number; results: SetPuzzleResult[] }
  | { phase: 'summary'; setId: string; cycle: number; results: SetPuzzleResult[]; bestBefore: number | null };

function bestTime(set: WoodpeckerSet): number | null {
  return set.cycles.length ? Math.min(...set.cycles.map((c) => c.timeSecs)) : null;
}

function sumSecs(results: SetPuzzleResult[]): number {
  return results.reduce((a, r) => a + r.timeSecs, 0);
}

function countSolved(results: SetPuzzleResult[]): number {
  return results.filter((r) => r.solved).length;
}

function Builder({ misses, onBuilt }: { misses: Puzzle[]; onBuilt: (puzzles: Puzzle[]) => void }) {
  const [size, setSize] = useState<SetSize>('10');
  const [build, setBuild] = useState<BuildState | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const total = Number(size);
  const fromMisses = Math.min(misses.length, total);

  useEffect(() => () => abortRef.current?.abort(), []);

  const run = useCallback(async () => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const picked = misses.slice(0, total);
    const seen = new Set(picked.map((p) => p.id));
    let failures = 0;
    setBuild({ done: picked.length, total, error: null, partial: picked });
    while (picked.length < total && failures < MAX_FAILURES) {
      try {
        const p = await fetchPuzzle({ kind: 'next' }, ctrl.signal);
        if (ctrl.signal.aborted) return;
        if (seen.has(p.id)) {
          failures += 1;
          continue;
        }
        seen.add(p.id);
        picked.push(p);
        setBuild({ done: picked.length, total, error: null, partial: [...picked] });
      } catch {
        if (ctrl.signal.aborted) return;
        failures += 1;
      }
    }
    if (picked.length >= total) {
      setBuild(null);
      onBuilt(picked);
      return;
    }
    setBuild({ done: picked.length, total, error: 'Lichess stopped answering before the set was full.', partial: picked });
  }, [misses, total, onBuilt]);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setBuild(null);
  }, []);

  const busy = build !== null && build.error === null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-3">
          <span className="eyebrow">Set size</span>
          <Segmented label="Set size" options={SIZE_OPTIONS} value={size} onChange={setSize} />
        </div>
        <p className="text-[14px] text-bone-faint">
          <span className="tnum font-mono text-bone-dim">{fromMisses}</span> from your misses,{' '}
          <span className="tnum font-mono text-bone-dim">{total - fromMisses}</span> fresh from lichess.
        </p>
        {busy ? (
          <Button onClick={cancel}>Cancel</Button>
        ) : (
          <Button variant="primary" size="lg" onClick={() => void run()}>
            Build set
          </Button>
        )}
      </div>
      {build && (
        <div role="status" aria-live="polite">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="eyebrow">{build.error ? 'Stopped' : 'Collecting puzzles'}</span>
            <span className="tnum font-mono text-[13px] text-bone-dim">
              {build.done} / {build.total}
            </span>
          </div>
          <Meter value={build.done / build.total} label="Set progress" />
          {build.error && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <p className="text-[14px] text-bad">{build.error}</p>
              <div className="flex gap-2">
                <Button onClick={() => void run()}>Try again</Button>
                {build.partial.length >= MIN_PARTIAL && (
                  <Button
                    variant="primary"
                    onClick={() => {
                      setBuild(null);
                      onBuilt(build.partial);
                    }}
                  >
                    Use {build.partial.length} puzzles
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SetDetail({ set, onStart, onDelete }: { set: WoodpeckerSet; onStart: () => void; onDelete: () => void }) {
  const last = set.cycles[set.cycles.length - 1];
  const best = bestTime(set);
  return (
    <div className="mt-10 flex flex-col gap-10">
      <StatStrip>
        <Stat label="Cycles" value={set.cycles.length} size="md" />
        <Stat label="Best time" value={best === null ? '—' : formatClock(best)} size="md" tone={best === null ? 'default' : 'primary'} />
        <Stat label="Last time" value={last ? formatClock(last.timeSecs) : '—'} size="md" />
        <Stat label="Last accuracy" value={last ? `${Math.round((last.solved / last.total) * 100)}%` : '—'} size="md" />
      </StatStrip>
      {set.cycles.length > 0 ? (
        <div>
          <span className="eyebrow mb-4 block">Cycle times, faster is better</span>
          <CycleChart cycles={set.cycles} />
        </div>
      ) : (
        <p className="display-serif text-[24px] text-bone-dim">No cycles yet. The first one sets your time to beat.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="lg" onClick={onStart}>
          {set.cycles.length === 0 ? 'Start first cycle' : `Start cycle ${set.cycles.length + 1}`}
        </Button>
        <Button variant="danger" size="lg" onClick={onDelete}>
          Delete set
        </Button>
      </div>
    </div>
  );
}

function Summary({ run, set, onNext, onBack }: { run: Extract<Run, { phase: 'summary' }>; set: WoodpeckerSet; onNext: () => void; onBack: () => void }) {
  const secs = sumSecs(run.results);
  const solved = countSolved(run.results);
  const delta = run.bestBefore === null ? null : run.bestBefore - secs;
  const faster = delta !== null && delta > 0;
  return (
    <Reveal index={0} className="flex flex-col gap-10">
      <StatStrip>
        <Stat label="Cycle time" value={formatClock(secs)} size="lg" tone={faster || delta === null ? 'primary' : 'default'} />
        <Stat label="Accuracy" value={`${Math.round((solved / run.results.length) * 100)}%`} size="lg" />
        <Stat label="Solved" value={`${solved} / ${run.results.length}`} size="lg" />
      </StatStrip>
      <p className="display-serif text-[30px] text-bone-dim" role="status">
        {delta === null
          ? 'That is your time to beat.'
          : faster
            ? `${formatClock(delta)} faster than your previous best.`
            : delta === 0
              ? 'Level with your previous best.'
              : `${formatClock(-delta)} slower than your best. Go again.`}
      </p>
      <CycleChart cycles={set.cycles} />
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="lg" onClick={onNext}>
          Start cycle {run.cycle + 1}
        </Button>
        <Button size="lg" onClick={onBack}>
          Back to sets
        </Button>
      </div>
    </Reveal>
  );
}

export default function WoodpeckerPage() {
  const ready = useStoreReady();
  const sets = usePuzzleStore((s) => s.sets);
  const misses = usePuzzleStore((s) => s.misses);
  const createSet = usePuzzleStore((s) => s.createSet);
  const deleteSet = usePuzzleStore((s) => s.deleteSet);
  const addCycle = usePuzzleStore((s) => s.addCycle);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [run, setRun] = useState<Run | null>(null);

  const selected = useMemo(() => sets.find((s) => s.id === selectedId) ?? sets[0] ?? null, [sets, selectedId]);
  const runSet = run ? sets.find((s) => s.id === run.setId) ?? null : null;

  const onBuilt = useCallback(
    (puzzles: Puzzle[]) => {
      setSelectedId(createSet(puzzles).id);
    },
    [createSet],
  );

  const startCycle = useCallback((set: WoodpeckerSet) => {
    setRun({ phase: 'solving', setId: set.id, cycle: set.cycles.length + 1, index: 0, results: [] });
  }, []);

  const onDone = useCallback(
    (result: SetPuzzleResult) => {
      setRun((r) => {
        if (!r || r.phase !== 'solving') return r;
        const set = sets.find((s) => s.id === r.setId);
        if (!set) return null;
        const results = [...r.results, result];
        if (results.length < set.puzzles.length) return { ...r, index: r.index + 1, results };
        addCycle(set.id, { timeSecs: sumSecs(results), solved: countSolved(results), total: results.length });
        return { phase: 'summary', setId: set.id, cycle: r.cycle, results, bestBefore: bestTime(set) };
      });
    },
    [sets, addCycle],
  );

  if (run?.phase === 'solving' && runSet) {
    const puzzle = runSet.puzzles[run.index];
    return (
      <Page width="wide">
        <PageHeader
          eyebrow="Train — Woodpecker"
          title={`Cycle ${run.cycle}`}
          size="md"
          aside={
            <Button variant="ghost" onClick={() => setRun(null)}>
              Leave cycle
            </Button>
          }
        />
        <SetSolver
          key={`${run.cycle}-${run.index}`}
          puzzle={puzzle}
          index={run.index}
          total={runSet.puzzles.length}
          solvedSoFar={countSolved(run.results)}
          cycleSecs={sumSecs(run.results)}
          cycleNumber={run.cycle}
          onDone={onDone}
        />
      </Page>
    );
  }

  if (run?.phase === 'summary' && runSet) {
    return (
      <Page width="default">
        <PageHeader eyebrow="Train — Woodpecker" title={`Cycle ${run.cycle}`} accent="done." size="md" />
        <Summary run={run} set={runSet} onNext={() => startCycle(runSet)} onBack={() => setRun(null)} />
      </Page>
    );
  }

  return (
    <Page width="default">
      <PageHeader
        eyebrow="Train — Woodpecker"
        title="Same puzzles,"
        accent="faster."
        description="Build a fixed set, solve all of it, then solve it again. Each cycle should take less time than the last."
      />
      <Section title="Build a" accent="set">
        <Builder misses={ready ? misses : []} onBuilt={onBuilt} />
      </Section>
      <Section title="Your" accent="sets">
        {!ready ? (
          <Skeleton className="h-32 w-full" />
        ) : sets.length === 0 ? (
          <EmptyState
            title="Nothing to repeat yet."
            body="Build your first set above. Puzzles you miss in the trainer are used first, then fresh ones fill the rest."
            actions={<ButtonLink href="/train/puzzles">Solve some puzzles</ButtonLink>}
          />
        ) : (
          <>
            <IndexList>
              {sets.map((s, i) => {
                const best = bestTime(s);
                return (
                  <IndexRow
                    key={s.id}
                    n={i + 1}
                    index={i}
                    size="md"
                    accent={selected?.id === s.id}
                    onClick={() => setSelectedId(s.id)}
                    title={`${s.puzzles.length} puzzles`}
                    note={`${s.cycles.length} ${s.cycles.length === 1 ? 'cycle' : 'cycles'} · created ${new Date(s.createdAt).toLocaleDateString()}`}
                    meta={<span className="tnum font-mono text-[15px] text-bone-dim">{best === null ? 'no time' : formatClock(best)}</span>}
                  />
                );
              })}
            </IndexList>
            {selected && (
              <SetDetail
                set={selected}
                onStart={() => startCycle(selected)}
                onDelete={() => {
                  deleteSet(selected.id);
                  setSelectedId(null);
                }}
              />
            )}
          </>
        )}
      </Section>
    </Page>
  );
}
