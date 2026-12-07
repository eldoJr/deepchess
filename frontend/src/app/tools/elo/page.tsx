'use client';
import { useState } from 'react';
import { ExpectedCurve } from '@/components/tools/ExpectedCurve';
import { NumberStepper } from '@/components/tools/NumberStepper';
import { CountUp, Page, PageHeader, Reveal, Section, Segmented, Stat, StatStrip } from '@/components/ui';

type KChoice = '10' | '20' | '32' | '40' | 'custom';

const K_OPTIONS = [
  { value: '10', label: '10' },
  { value: '20', label: '20' },
  { value: '32', label: '32' },
  { value: '40', label: '40' },
  { value: 'custom', label: 'Custom' },
] as const;

const expectedScore = (mine: number, theirs: number) => 1 / (1 + Math.pow(10, (theirs - mine) / 400));

export default function EloPage() {
  const [mine, setMine] = useState(1500);
  const [theirs, setTheirs] = useState(1600);
  const [choice, setChoice] = useState<KChoice>('20');
  const [custom, setCustom] = useState(24);

  const k = choice === 'custom' ? custom : Number(choice);
  const expected = expectedScore(mine, theirs);
  const change = (score: number) => k * (score - expected);

  return (
    <Page>
      <PageHeader eyebrow="Tools — Rating" title="Elo" accent="calculator." description="See what a single result does to your rating, and how likely each result was to begin with." />
      <div className="grid items-start gap-20 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
        <Reveal index={3} className="flex flex-col gap-9">
          <NumberStepper id="elo-mine" label="Your rating" value={mine} min={100} max={3500} step={25} onChange={setMine} />
          <NumberStepper id="elo-theirs" label="Opponent rating" value={theirs} min={100} max={3500} step={25} onChange={setTheirs} />
          <div className="flex flex-col gap-3">
            <span className="eyebrow">K-factor</span>
            <Segmented options={K_OPTIONS} value={choice} onChange={setChoice} label="K-factor" />
            {choice === 'custom' && (
              <div className="mt-3">
                <NumberStepper id="elo-k" label="Custom K" value={custom} min={1} max={100} step={1} onChange={setCustom} />
              </div>
            )}
            <p className="text-[12.5px] text-bone-faint">Higher K moves ratings faster. FIDE uses 40 for new players, 20 below 2400, 10 above.</p>
          </div>
        </Reveal>

        <Reveal index={4} className="flex min-w-0 flex-col gap-14">
          <div>
            <span className="eyebrow">Expected score</span>
            <p className="display tnum mt-3 text-[clamp(64px,7vw,112px)] text-primary" aria-live="polite">
              <CountUp value={expected} decimals={2} />
            </p>
            <p className="mt-2 text-[13px] text-bone-faint">
              You are expected to score <span className="tnum font-mono text-bone-dim">{(expected * 100).toFixed(1)}%</span> of the points against this opponent.
            </p>
          </div>
          <StatStrip>
            <Stat label="If you win" value={change(1)} signed decimals={1} tone="good" size="lg" />
            <Stat label="If you draw" value={change(0.5)} signed decimals={1} size="lg" />
            <Stat label="If you lose" value={change(0)} signed decimals={1} tone="bad" size="lg" />
          </StatStrip>
          <Section title="Expected score" accent="by rating gap">
            <ExpectedCurve diff={mine - theirs} />
          </Section>
        </Reveal>
      </div>
    </Page>
  );
}
