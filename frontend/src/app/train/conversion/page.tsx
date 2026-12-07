'use client';
import { useMemo, useState } from 'react';
import { ConversionPlayer } from '@/components/train/mistakes/ConversionPlayer';
import { MiningGate } from '@/components/train/mistakes/MiningGate';
import { IndexList, IndexRow, Page, PageHeader, Section, Stat, Tag } from '@/components/ui';
import { useMistakeBank } from '@/hooks/useMistakeBank';

export default function ConversionPage() {
  const bank = useMistakeBank();
  const { conversions, stats, recordAttempt } = bank;
  const [openId, setOpenId] = useState<string | null>(null);

  const spots = useMemo(
    () => [...conversions].sort((a, b) => b.date.localeCompare(a.date) || a.ply - b.ply),
    [conversions],
  );
  const current = spots.find((s) => s.id === openId);
  const converted = spots.filter((s) => (stats[s.id]?.successes ?? 0) > 0).length;

  return (
    <Page width="wide">
      <PageHeader
        eyebrow="Train — Technique"
        title="Won the position,"
        accent="lost the game."
        description="Positions from your games where you were three pawns up and still failed to win. Play them out against the engine at full strength and prove you can finish."
        aside={
          <div className="flex gap-12">
            <Stat label="Positions" value={spots.length} size="md" loading={!bank.ready} />
            <Stat label="Converted" value={converted} size="md" tone="good" loading={!bank.ready} />
          </div>
        }
      />
      <MiningGate bank={bank} kind="conversions" hasItems={spots.length > 0}>
        {current ? (
          <ConversionPlayer
            key={current.id}
            spot={current}
            engine={bank.engine}
            onFinished={(ok) => recordAttempt(current.id, ok)}
            onBack={() => setOpenId(null)}
          />
        ) : (
          <Section title="Pick a position" accent="to play out">
            <IndexList>
              {spots.map((s, i) => {
                const st = stats[s.id];
                return (
                  <IndexRow
                    key={s.id}
                    n={i + 1}
                    index={i}
                    onClick={() => setOpenId(s.id)}
                    title={`vs ${s.opponent}`}
                    note={`Move ${Math.floor(s.ply / 2) + 1} · ${s.playerColor === 'white' ? 'White' : 'Black'} · ${s.role === 'first' ? 'first time ahead' : 'last winning chance'} · ${new Date(s.date).toLocaleDateString()}`}
                    meta={
                      <span className="flex items-center gap-2">
                        {(st?.successes ?? 0) > 0 && <Tag tone="good">Converted</Tag>}
                        <Tag tone={s.outcome === 'loss' ? 'bad' : 'default'}>{s.outcome === 'loss' ? 'Lost' : 'Drawn'}</Tag>
                        <span className="tnum font-mono text-[18px] text-primary">+{s.advantage.toFixed(1)}</span>
                      </span>
                    }
                  />
                );
              })}
            </IndexList>
          </Section>
        )}
      </MiningGate>
    </Page>
  );
}
