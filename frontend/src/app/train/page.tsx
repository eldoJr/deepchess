'use client';
import { IndexList, IndexRow, Page, PageHeader } from '@/components/ui';
import { formatClock } from '@/lib/puzzles';
import { usePuzzleStore, useStoreReady } from '@/store/puzzleStore';

function Meta({ value, label }: { value: string; label: string }) {
  return (
    <span className="flex flex-col items-end gap-1">
      <span className="tnum font-mono text-[18px] text-bone">{value}</span>
      <span className="eyebrow">{label}</span>
    </span>
  );
}

export default function TrainPage() {
  const ready = useStoreReady();
  const rating = usePuzzleStore((s) => s.rating);
  const attempts = usePuzzleStore((s) => s.attempts.length);
  const misses = usePuzzleStore((s) => s.misses.length);
  const sets = usePuzzleStore((s) => s.sets);

  const bestCycle = ready
    ? sets.flatMap((s) => s.cycles).reduce<number | null>((b, c) => (b === null || c.timeSecs < b ? c.timeSecs : b), null)
    : null;

  return (
    <Page width="default">
      <PageHeader
        eyebrow="Train"
        title="Pick a"
        accent="module."
        description="Tactics, pattern repetition, and drills built from your own games. Progress is kept on this device."
      />
      <IndexList>
        <IndexRow
          n={1}
          index={0}
          href="/train/puzzles"
          title="Puzzles"
          note="Unlimited lichess puzzles with an Elo that follows you."
          meta={ready && attempts > 0 ? <Meta value={String(rating)} label="Your rating" /> : undefined}
        />
        <IndexRow
          n={2}
          index={1}
          href="/train/woodpecker"
          title="Woodpecker"
          note="Solve one fixed set again and again, each cycle faster."
          meta={
            bestCycle !== null ? (
              <Meta value={formatClock(bestCycle)} label="Best cycle" />
            ) : ready && misses > 0 ? (
              <Meta value={String(misses)} label="Misses queued" />
            ) : undefined
          }
        />
        <IndexRow
          n={3}
          index={2}
          href="/train/blunder-shield"
          title="Blunder Shield"
          note="Spot the blunder before it costs you. Trained on your losses."
        />
        <IndexRow
          n={4}
          index={3}
          href="/train/blunder-training"
          title="Blunder Training"
          note="Replay every mistake with the coach in your ear."
        />
        <IndexRow
          n={5}
          index={4}
          href="/train/conversion"
          title="Conversion Trainer"
          note="Won the position, lost the game? Drill the moments you let it slip."
        />
        <IndexRow
          n={6}
          index={5}
          href="/train/openings"
          title="Opening Trainer"
          note="Drill your repertoire move by move with a coach on every line."
        />
      </IndexList>
    </Page>
  );
}
