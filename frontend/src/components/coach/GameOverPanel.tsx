'use client';
import { motion } from 'framer-motion';
import { Button, ButtonLink, CountUp } from '@/components/ui';
import { EASE_EXPO } from '@/lib/motion';
import type { GameSummary } from './review';

export interface GameOutcome {
  title: string;
  sub: string;
}

function Figure({ label, value, suffix = '' }: { label: string; value: number; suffix?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="eyebrow">{label}</span>
      <span className="display tnum text-[30px] text-bone">
        <CountUp value={value} suffix={suffix} />
      </span>
    </div>
  );
}

interface GameOverPanelProps {
  outcome: GameOutcome;
  summary: GameSummary;
  onReview: () => void;
  onRematch: () => void;
  onNewGame: () => void;
}

export function GameOverPanel({ outcome, summary, onReview, onRematch, onNewGame }: GameOverPanelProps) {
  return (
    <motion.div
      className="absolute inset-0 z-50 flex items-center justify-center bg-ink/85 p-4 backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6, ease: EASE_EXPO, delay: 0.4 }}
    >
      <motion.div
        role="dialog"
        aria-label="Game summary"
        className="surface flex max-h-full w-full max-w-[400px] flex-col overflow-y-auto"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: EASE_EXPO, delay: 0.5 }}
      >
        <div className="border-b border-ink-line px-6 pb-5 pt-6">
          <span className="eyebrow">Game over</span>
          <h2 className="display mt-3 text-[40px] text-bone">{outcome.title}</h2>
          <p className="display-serif mt-1 text-[17px] text-bone-dim">{outcome.sub}</p>
        </div>
        {summary.moves > 0 ? (
          <div className="grid grid-cols-3 gap-x-4 gap-y-5 border-b border-ink-line px-6 py-5">
            <Figure label="Accuracy" value={Math.round(summary.accuracy)} suffix="%" />
            <Figure label="Best streak" value={summary.bestStreak} />
            <Figure label="Reviewed" value={summary.moves} />
            <Figure label="Inaccuracies" value={summary.inaccuracies} />
            <Figure label="Mistakes" value={summary.mistakes} />
            <Figure label="Blunders" value={summary.blunders} />
          </div>
        ) : (
          <p className="border-b border-ink-line px-6 py-5 text-[14px] text-bone-faint">
            No moves were reviewed in this game.
          </p>
        )}
        <div className="flex flex-col gap-2 p-5">
          <Button variant="primary" onClick={onReview}>
            Review in analysis
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={onRematch}>Rematch</Button>
            <Button onClick={onNewGame}>New game</Button>
          </div>
          <ButtonLink href="/supercoach/chat" variant="ghost">
            Ask coach
          </ButtonLink>
        </div>
      </motion.div>
    </motion.div>
  );
}
