'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { MiningGate } from '@/components/train/mistakes/MiningGate';
import { PositionTrainer } from '@/components/train/mistakes/PositionTrainer';
import { SessionStrip } from '@/components/train/mistakes/SessionStrip';
import { Button, EmptyState, Page, PageHeader, Stat, Tag } from '@/components/ui';
import { useMistakeBank } from '@/hooks/useMistakeBank';
import { dueOrder, isDue } from '@/lib/training/srs';
import type { MinedPosition } from '@/lib/training/types';

const SHIELD_TOLERANCE = 5;

interface Session {
  shielded: number;
  slipped: number;
  streak: number;
}

const FRESH_SESSION: Session = { shielded: 0, slipped: 0, streak: 0 };

export default function BlunderShieldPage() {
  const bank = useMistakeBank();
  const { ready, mistakes, stats, recordAttempt } = bank;
  const [order, setOrder] = useState<string[]>([]);
  const [cursor, setCursor] = useState(0);
  const [session, setSession] = useState<Session>(FRESH_SESSION);
  const statsRef = useRef(stats);
  statsRef.current = stats;

  // The queue is fixed for a round; newly mined positions are appended to it.
  useEffect(() => {
    if (!ready) return;
    setOrder((prev) => {
      const known = new Set(prev);
      const fresh = dueOrder(
        mistakes.filter((m) => !known.has(m.id)),
        statsRef.current,
        Date.now(),
      ).map((m) => m.id);
      return fresh.length > 0 ? [...prev, ...fresh] : prev;
    });
  }, [ready, mistakes]);

  const queue = useMemo(() => {
    const byId = new Map(mistakes.map((m) => [m.id, m] as const));
    return order.flatMap((id) => {
      const m = byId.get(id);
      return m ? [m] : [];
    });
  }, [order, mistakes]);

  const dueCount = useMemo(() => mistakes.filter((m) => isDue(stats[m.id], Date.now())).length, [mistakes, stats]);
  const current: MinedPosition | undefined = queue[cursor];
  const due = current ? isDue(stats[current.id], Date.now()) : false;

  const onResolved = (ok: boolean) => {
    if (!current) return;
    recordAttempt(current.id, ok);
    setSession((s) => ({
      shielded: s.shielded + (ok ? 1 : 0),
      slipped: s.slipped + (ok ? 0 : 1),
      streak: ok ? s.streak + 1 : 0,
    }));
  };

  const nextRound = () => {
    setOrder(dueOrder(mistakes, stats, Date.now()).map((m) => m.id));
    setCursor(0);
  };

  return (
    <Page width="wide">
      <PageHeader
        eyebrow="Train — Blunders"
        title="Blunder"
        accent="shield."
        description="Spot the blunder before it costs you. Each position is one where you slipped in a real game, ordered by when it is due for review."
        aside={
          <div className="flex gap-12">
            <Stat label="Due now" value={dueCount} size="md" tone={dueCount > 0 ? 'primary' : 'default'} loading={!ready} />
            <Stat label="In the bank" value={mistakes.length} size="md" loading={!ready} />
          </div>
        }
      />
      <MiningGate bank={bank} kind="mistakes" hasItems={mistakes.length > 0}>
        <SessionStrip
          items={[
            { label: 'Shielded', value: session.shielded, tone: 'good' },
            { label: 'Slipped', value: session.slipped, tone: session.slipped > 0 ? 'bad' : 'default' },
            { label: 'Streak', value: session.streak, tone: session.streak > 2 ? 'primary' : 'default' },
          ]}
        />
        {current ? (
          <>
            <div className="mb-6 flex items-center gap-3">
              <span className="tnum font-mono text-[12px] text-bone-faint">
                {String(cursor + 1).padStart(2, '0')} / {String(queue.length).padStart(2, '0')}
              </span>
              <Tag tone={due ? 'primary' : 'default'}>{due ? 'Due' : 'Ahead of schedule'}</Tag>
            </div>
            <PositionTrainer
              key={current.id}
              position={current}
              engine={bank.engine}
              maxTries={1}
              tolerance={SHIELD_TOLERANCE}
              eyebrow="Spot the move"
              verdict={{ good: 'Shielded.', bad: 'Slipped.' }}
              nextLabel={cursor + 1 < queue.length ? 'Next position' : 'Finish round'}
              onResolved={onResolved}
              onNext={() => setCursor((c) => c + 1)}
            />
          </>
        ) : (
          <EmptyState
            title="Round complete."
            body={`${session.shielded} shielded, ${session.slipped} slipped. Positions you missed come back first next round.`}
            actions={
              <Button variant="primary" icon={<RotateCcw size={14} strokeWidth={1.75} />} onClick={nextRound}>
                Start another round
              </Button>
            }
          />
        )}
      </MiningGate>
    </Page>
  );
}
