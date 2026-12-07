'use client';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button, Page, PageHeader, Reveal, Section, Segmented, Tag, type SegmentedOption } from '@/components/ui';
import { BOTS, BOT_BY_ID, ratingLabel } from '@/lib/bots';
import { TIME_CONTROLS } from '@/hooks/useGameClock';
import type { Color } from '@/lib/chess';
import { COACH_LEVELS, type GameSetup } from './config';
import type { CoachLevel } from './review';

type ColorChoice = Color | 'random';

const BOT_OPTIONS: SegmentedOption<string>[] = BOTS.map((b) => ({ value: b.id, label: b.name }));
const COLOR_OPTIONS: SegmentedOption<ColorChoice>[] = [
  { value: 'white', label: 'White' },
  { value: 'black', label: 'Black' },
  { value: 'random', label: 'Random' },
];
const TC_OPTIONS: SegmentedOption<string>[] = TIME_CONTROLS.map((t) => ({ value: t.label, label: t.label }));
const LEVEL_OPTIONS: SegmentedOption<CoachLevel>[] = COACH_LEVELS.map((l) => ({ value: l.value, label: l.label }));

export function CoachSetup({ onStart }: { onStart: (setup: GameSetup) => void }) {
  const [botId, setBotId] = useState('bishop');
  const [color, setColor] = useState<ColorChoice>('white');
  const [tcLabel, setTcLabel] = useState('Unlimited');
  const [level, setLevel] = useState<CoachLevel>('guided');
  const bot = BOT_BY_ID[botId] ?? BOTS[0];
  const levelMeta = COACH_LEVELS.find((l) => l.value === level) ?? COACH_LEVELS[1];

  function start() {
    const playerColor: Color = color === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : color;
    const tc = TIME_CONTROLS.find((t) => t.label === tcLabel) ?? TIME_CONTROLS[TIME_CONTROLS.length - 1];
    onStart({ bot, playerColor, tc, level });
  }

  return (
    <Page width="narrow">
      <PageHeader
        eyebrow="Play — Coach"
        title="Play with a"
        accent="coach beside you."
        description="A real game against the engine, in your browser. Between moves the coach reads the position and tells you what you missed."
      />
      <Reveal index={4}>
        <div className="flex flex-col gap-14">
          <Section title="Opponent" accent="strength">
            <Segmented options={BOT_OPTIONS} value={botId} onChange={setBotId} label="Opponent" />
            <div className="mt-6 flex items-end justify-between gap-8 border-t border-ink-line pt-5">
              <div className="min-w-0">
                <p className="display text-[26px] text-bone">{bot.name}</p>
                <p className="mt-2 max-w-[52ch] text-[14px] leading-relaxed text-bone-dim">{bot.personality}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <span className="tnum font-mono text-[26px] text-bone">{bot.rating}</span>
                <Tag>{ratingLabel(bot.rating)}</Tag>
              </div>
            </div>
          </Section>
          <Section title="Your" accent="colour">
            <Segmented options={COLOR_OPTIONS} value={color} onChange={setColor} label="Your colour" />
          </Section>
          <Section title="Time" accent="control">
            <Segmented options={TC_OPTIONS} value={tcLabel} onChange={setTcLabel} label="Time control" />
          </Section>
          <Section title="Coaching" accent="level">
            <Segmented options={LEVEL_OPTIONS} value={level} onChange={setLevel} label="Coaching level" />
            <p className="mt-5 max-w-[56ch] text-[14px] leading-relaxed text-bone-dim" aria-live="polite">
              {levelMeta.blurb}
            </p>
          </Section>
          <div className="border-t border-ink-line pt-8">
            <Button variant="primary" size="lg" trailing={<ArrowRight size={16} strokeWidth={1.5} />} onClick={start}>
              Start game
            </Button>
          </div>
        </div>
      </Reveal>
    </Page>
  );
}
