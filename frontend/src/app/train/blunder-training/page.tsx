'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { GameMoveList } from '@/components/play/GameMoveList';
import { MiningGate } from '@/components/train/mistakes/MiningGate';
import { groupByGame, MistakeIndex } from '@/components/train/mistakes/MistakeIndex';
import { MistakeExplanation } from '@/components/train/mistakes/MistakeExplanation';
import { PositionTrainer } from '@/components/train/mistakes/PositionTrainer';
import { Button, EmptyState, Page, PageHeader, Section, Segmented, Stat, type SegmentedOption } from '@/components/ui';
import { useMistakeBank } from '@/hooks/useMistakeBank';
import type { MinedGame, MinedPosition } from '@/lib/training/types';

type Filter = 'all' | 'blunder' | 'mistake' | 'open';

const FILTERS: readonly SegmentedOption<Filter>[] = [
  { value: 'all', label: 'All' },
  { value: 'blunder', label: 'Blunders' },
  { value: 'mistake', label: 'Mistakes' },
  { value: 'open', label: 'Not solved yet' },
];

const REVIEW_TOLERANCE = 3;
const MAX_TRIES = 3;

interface GameContextProps {
  position: MinedPosition;
  game: MinedGame;
  revealed: boolean;
  mistakes: readonly MinedPosition[];
  onOpen: (id: string) => void;
}

/** The whole game with its classifications; the move to find stays hidden until it is resolved. */
function GameContext({ position, game, revealed, mistakes, onOpen }: GameContextProps) {
  const upTo = revealed ? game.sans.length : position.ply;
  const startMoveNumber = Number(game.startFen.split(' ')[5] ?? 1);
  return (
    <Section title="The game" accent={`vs ${game.opponent}`} className="mt-16">
      <div className="flex h-[300px] max-w-[640px] flex-col border-y border-ink-line">
        <GameMoveList
          moves={game.sans.slice(0, upTo)}
          annotations={game.classes.slice(0, upTo)}
          currentIndex={revealed ? position.ply : position.ply - 1}
          startMoveNumber={startMoveNumber}
          onClickMove={(i) => {
            const target = mistakes.find((m) => m.gameId === game.id && m.ply === i);
            if (target) onOpen(target.id);
          }}
        />
      </div>
      <p className="mt-3 text-[12px] text-bone-faint">Select a flagged move to jump to that mistake.</p>
    </Section>
  );
}

export default function BlunderTrainingPage() {
  const bank = useMistakeBank();
  const { mistakes, games, stats, recordAttempt } = bank;
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  const visible = useMemo(
    () =>
      mistakes.filter((m) => {
        if (filter === 'blunder' || filter === 'mistake') return m.class === filter;
        if (filter === 'open') return (stats[m.id]?.successes ?? 0) === 0;
        return true;
      }),
    [mistakes, stats, filter],
  );
  const groups = useMemo(() => groupByGame(visible, games), [visible, games]);
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  const open = useCallback((id: string | null) => {
    setRevealed(false);
    setOpenId(id);
  }, []);

  const current = openId ? mistakes.find((m) => m.id === openId) : undefined;
  const currentIndex = current ? flat.findIndex((m) => m.id === current.id) : -1;
  const next = currentIndex >= 0 ? flat[currentIndex + 1] : undefined;

  useEffect(() => {
    if (!openId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') open(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId, open]);

  const solved = mistakes.filter((m) => (stats[m.id]?.successes ?? 0) > 0).length;
  const game = current ? games[current.gameId] : undefined;

  return (
    <Page width="wide">
      <PageHeader
        eyebrow="Train — Review"
        title="Replay every"
        accent="mistake."
        description="Every blunder and mistake the engine found in your games. Open one, find the move you missed, then read what went wrong."
        aside={
          <div className="flex gap-12">
            <Stat label="Mistakes" value={mistakes.length} size="md" loading={!bank.ready} />
            <Stat label="Solved" value={solved} size="md" tone="good" loading={!bank.ready} />
          </div>
        }
      />
      <MiningGate bank={bank} kind="mistakes" hasItems={mistakes.length > 0}>
        {current ? (
          <>
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
              <Button variant="ghost" size="sm" icon={<ArrowLeft size={14} strokeWidth={1.75} />} onClick={() => open(null)}>
                All mistakes
              </Button>
              <span className="tnum font-mono text-[12px] text-bone-faint">
                Move {Math.floor(current.ply / 2) + 1} · vs {current.opponent}
              </span>
            </div>
            <PositionTrainer
              key={current.id}
              position={current}
              engine={bank.engine}
              maxTries={MAX_TRIES}
              tolerance={REVIEW_TOLERANCE}
              eyebrow="Find the best move"
              verdict={{ good: 'Found it.', bad: 'Out of tries.' }}
              autoPlayback
              nextLabel={next ? 'Next mistake' : 'Back to the list'}
              onResolved={(ok) => {
                recordAttempt(current.id, ok);
                setRevealed(true);
              }}
              onNext={() => open(next ? next.id : null)}
              resolvedExtra={<MistakeExplanation position={current} engine={bank.engine} />}
            />
            {game && <GameContext position={current} game={game} revealed={revealed} mistakes={mistakes} onOpen={open} />}
          </>
        ) : (
          <>
            <div className="mb-10">
              <Segmented options={FILTERS} value={filter} onChange={setFilter} label="Filter mistakes" />
            </div>
            {groups.length > 0 ? (
              <MistakeIndex groups={groups} stats={stats} onOpen={open} />
            ) : (
              <EmptyState
                title="Nothing in this view."
                body="Try another filter to see the rest of your mistakes."
                actions={<Button onClick={() => setFilter('all')}>Show all</Button>}
              />
            )}
          </>
        )}
      </MiningGate>
    </Page>
  );
}
