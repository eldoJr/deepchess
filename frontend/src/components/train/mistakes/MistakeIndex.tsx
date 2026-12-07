'use client';
import { useMemo } from 'react';
import { Tag, IndexList, IndexRow } from '@/components/ui';
import { MOVE_CLASS_META } from '@/lib/chess';
import type { MinedGame, MinedPosition, Outcome, PositionStats } from '@/lib/training/types';

export interface GameGroup {
  game: MinedGame | null;
  gameId: string;
  items: MinedPosition[];
}

const OUTCOME_LABEL: Record<Outcome, string> = { win: 'Won', loss: 'Lost', draw: 'Drawn', unknown: 'Unfinished' };
const OUTCOME_TONE = { win: 'good', loss: 'bad', draw: 'default', unknown: 'default' } as const;

/** Groups mistakes by game, newest game first and moves in game order. */
export function groupByGame(items: readonly MinedPosition[], games: Readonly<Record<string, MinedGame>>): GameGroup[] {
  const map = new Map<string, MinedPosition[]>();
  for (const m of items) map.set(m.gameId, [...(map.get(m.gameId) ?? []), m]);
  return [...map.entries()]
    .map(([gameId, list]) => ({
      gameId,
      game: games[gameId] ?? null,
      items: [...list].sort((a, b) => a.ply - b.ply),
    }))
    .sort((a, b) => (b.items[0]?.date ?? '').localeCompare(a.items[0]?.date ?? ''));
}

interface MistakeIndexProps {
  groups: readonly GameGroup[];
  stats: Readonly<Record<string, PositionStats>>;
  onOpen: (id: string) => void;
}

/** Mistakes listed under the game they came from. */
export function MistakeIndex({ groups, stats, onOpen }: MistakeIndexProps) {
  const numbering = useMemo(() => {
    let n = 0;
    return groups.map((g) => g.items.map(() => ++n));
  }, [groups]);

  return (
    <div className="flex flex-col gap-16">
      {groups.map((group, gi) => {
        const first = group.items[0];
        return (
          <section key={group.gameId} aria-label={`Game against ${first.opponent}`}>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-4">
              <h3 className="display text-[22px] text-bone">
                vs {first.opponent}
                <span className="display-serif text-bone-dim"> as {first.playerColor}</span>
              </h3>
              <span className="flex items-center gap-3">
                {group.game && <Tag tone={OUTCOME_TONE[group.game.outcome]}>{OUTCOME_LABEL[group.game.outcome]}</Tag>}
                <span className="tnum font-mono text-[12px] text-bone-faint">{new Date(first.date).toLocaleDateString()}</span>
              </span>
            </div>
            <IndexList>
              {group.items.map((m, i) => {
                const solved = (stats[m.id]?.successes ?? 0) > 0;
                const meta = MOVE_CLASS_META[m.class];
                return (
                  <IndexRow
                    key={m.id}
                    n={numbering[gi][i]}
                    size="md"
                    index={i}
                    onClick={() => onOpen(m.id)}
                    title={`Move ${Math.floor(m.ply / 2) + 1}`}
                    note={`${m.playerColor === 'white' ? 'White' : 'Black'} to move · −${Math.round(m.loss)} winning-chance points`}
                    meta={
                      <span className="flex items-center gap-2">
                        {solved && <Tag tone="good">Solved</Tag>}
                        <Tag tone={m.class === 'blunder' ? 'bad' : 'warn'}>{meta.label}</Tag>
                      </span>
                    }
                  />
                );
              })}
            </IndexList>
          </section>
        );
      })}
    </div>
  );
}
