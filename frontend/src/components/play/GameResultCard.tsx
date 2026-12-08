'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Crown, RotateCcw, ScanSearch, Swords, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { EASE_EXPO } from '@/lib/motion';
import type { Color } from '@/lib/chess';

export type ResultKind = 'win' | 'loss' | 'draw';
export type EndReason = 'checkmate' | 'resigned' | 'timeout' | 'stalemate' | 'draw';

export interface ResultSide {
  name: string;
  color: Color;
  rating?: number | null;
  /** Accent for the avatar border (bots have one). */
  accent?: string;
}

export interface ResultExtra {
  label: string;
  value: string;
  tone?: 'default' | 'good' | 'bad';
}

interface GameResultCardProps {
  result: ResultKind;
  reason: EndReason;
  you: ResultSide;
  opponent: ResultSide;
  /** Full moves played by both sides (plies / 2, rounded up). */
  moves: number;
  /** Your accuracy in percent, when it is known. */
  accuracy?: number | null;
  /** Rating change in points; omitted when the server did not report one. */
  eloDelta?: number | null;
  extras?: readonly ResultExtra[];
  onReview?: () => void;
  onRematch: () => void;
  onNewGame: () => void;
  /** Dismiss the card to look at the final position. */
  onClose: () => void;
}

const TITLE: Record<ResultKind, string> = { win: 'You won', loss: 'You lost', draw: 'Draw' };
const TONE: Record<ResultKind, { text: string; bar: string }> = {
  win: { text: 'text-good', bar: 'bg-good' },
  loss: { text: 'text-bad', bar: 'bg-bad' },
  draw: { text: 'text-bone-dim', bar: 'bg-bone-faint' },
};

/** One-line explanation, written from the player's point of view. */
export function reasonText(result: ResultKind, reason: EndReason, opponent: string): string {
  switch (reason) {
    case 'checkmate':
      return result === 'win' ? `You checkmated ${opponent}.` : `${opponent} checkmated you.`;
    case 'resigned':
      return result === 'win' ? `${opponent} resigned.` : 'You resigned.';
    case 'timeout':
      return result === 'win' ? `${opponent} ran out of time.` : 'You ran out of time.';
    case 'stalemate':
      return 'Stalemate. The side to move has no legal move.';
    default:
      return 'The position is drawn.';
  }
}

function score(result: ResultKind): [string, string] {
  if (result === 'win') return ['1', '0'];
  if (result === 'loss') return ['0', '1'];
  return ['\u00bd', '\u00bd'];
}

function Player({ side, winner, align }: { side: ResultSide; winner: boolean; align: 'start' | 'end' }) {
  return (
    <div className={`flex min-w-0 flex-col gap-2.5 ${align === 'end' ? 'items-end text-right' : 'items-start text-left'}`}>
      <span
        className="result-avatar relative flex h-14 w-14 items-center justify-center border bg-surface-raised font-mono text-[20px] font-medium uppercase text-bone"
        style={{ borderColor: side.accent ?? 'rgb(var(--ink-line-strong))' }}
        aria-hidden
      >
        {side.name[0]}
        {winner && <Crown size={13} strokeWidth={1.75} className="absolute -top-2 right-1 text-primary" />}
      </span>
      <div className="min-w-0 max-w-full">
        <p className="truncate text-[15px] font-medium leading-tight tracking-tight text-bone">{side.name}</p>
        <p className="mt-1 flex items-center gap-1.5 font-mono text-[11.5px] text-bone-faint" style={{ justifyContent: align === 'end' ? 'flex-end' : 'flex-start' }}>
          <span className={`inline-block h-2 w-2 border border-ink-line-strong ${side.color === 'white' ? 'bg-bone' : 'bg-ink-sunken'}`} aria-hidden />
          {side.rating != null && <span className="tnum">{side.rating}</span>}
        </p>
      </div>
    </div>
  );
}

function Figure({ label, value, tone = 'default' }: ResultExtra) {
  const color = tone === 'good' ? 'text-good' : tone === 'bad' ? 'text-bad' : 'text-bone';
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="eyebrow">{label}</span>
      <span className={`display tnum text-[26px] ${color}`}>{value}</span>
    </div>
  );
}

/** End-of-game summary shown over the board: result, both players, key numbers, next actions. */
export function GameResultCard({
  result,
  reason,
  you,
  opponent,
  moves,
  accuracy,
  eloDelta,
  extras = [],
  onReview,
  onRematch,
  onNewGame,
  onClose,
}: GameResultCardProps) {
  const primaryRef = useRef<HTMLButtonElement>(null);
  const [youScore, oppScore] = score(result);
  const tone = TONE[result];

  useEffect(() => {
    const t = window.setTimeout(() => primaryRef.current?.focus({ preventScroll: true }), 900);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const figures: ResultExtra[] = [
    { label: 'Moves', value: String(moves) },
    ...(accuracy != null ? [{ label: 'Accuracy', value: `${Math.round(accuracy)}%` }] : []),
    ...(eloDelta != null ? [{ label: 'Rating', value: `${eloDelta > 0 ? '+' : ''}${eloDelta}`, tone: eloDelta > 0 ? ('good' as const) : eloDelta < 0 ? ('bad' as const) : ('default' as const) }] : []),
    ...extras,
  ];

  const step = (i: number) => ({
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.7, ease: EASE_EXPO, delay: 0.55 + i * 0.07 },
  });

  return (
    <motion.div
      className="result-overlay absolute inset-0 z-50 grid place-items-center bg-ink/80 p-3 backdrop-blur-[2px] sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6, ease: EASE_EXPO, delay: 0.35 }}
    >
      <motion.section
        role="dialog"
        aria-labelledby="result-title"
        aria-describedby="result-reason"
        className="surface relative flex max-h-full w-full max-w-[390px] flex-col overflow-y-auto"
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.8, ease: EASE_EXPO, delay: 0.45 }}
      >
        <span className={`h-[3px] shrink-0 ${tone.bar}`} aria-hidden />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close summary and view the board"
          title="View board (Esc)"
          className="absolute right-2 top-[11px] z-10 flex h-9 w-9 items-center justify-center text-bone-faint transition-colors duration-400 ease-expo hover:text-bone"
        >
          <X size={17} strokeWidth={1.5} />
        </button>

        <header className="result-head px-6 pb-5 pt-5" role="status">
          <span className="eyebrow">Game over</span>
          <motion.h2 id="result-title" className={`display mt-3 text-[clamp(34px,11cqi,48px)] ${tone.text}`} {...step(0)}>
            {TITLE[result]}
          </motion.h2>
          <motion.p id="result-reason" className="display-serif mt-1.5 text-[17px] leading-snug text-bone-dim" {...step(1)}>
            {reasonText(result, reason, opponent.name)}
          </motion.p>
        </header>

        <motion.div className="result-players grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-y border-ink-line px-6 py-5" {...step(2)}>
          <Player side={you} winner={result === 'win'} align="start" />
          <div className="flex flex-col items-center gap-1" aria-label={`Score ${youScore} to ${oppScore}`}>
            <span className="display tnum flex items-baseline gap-2 text-[30px] text-bone">
              <span className={result === 'win' ? 'text-bone' : 'text-bone-dim'}>{youScore}</span>
              <span className="text-bone-faint">&ndash;</span>
              <span className={result === 'loss' ? 'text-bone' : 'text-bone-dim'}>{oppScore}</span>
            </span>
          </div>
          <Player side={opponent} winner={result === 'loss'} align="end" />
        </motion.div>

        <motion.div
          className="result-figures grid grid-cols-[repeat(auto-fit,minmax(84px,1fr))] gap-x-4 gap-y-4 border-b border-ink-line px-6 py-5"
          {...step(3)}
        >
          {figures.map((f) => (
            <Figure key={f.label} {...f} />
          ))}
        </motion.div>

        <motion.div className="result-actions flex flex-col gap-2 p-5" {...step(4)}>
          {onReview && (
            <Button ref={primaryRef} variant="primary" size="lg" icon={<ScanSearch size={16} strokeWidth={1.75} />} onClick={onReview}>
              Game review
            </Button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button ref={onReview ? undefined : primaryRef} variant={onReview ? 'secondary' : 'primary'} icon={<RotateCcw size={14} strokeWidth={1.75} />} onClick={onRematch}>
              Rematch
            </Button>
            <Button variant="secondary" icon={<Swords size={14} strokeWidth={1.75} />} onClick={onNewGame}>
              New game
            </Button>
          </div>
        </motion.div>
      </motion.section>
    </motion.div>
  );
}

/** Slim bar shown after the card is dismissed, so the result is never lost. */
export function ResultPill({ result, reason, opponent, onOpen }: { result: ResultKind; reason: EndReason; opponent: string; onOpen: () => void }) {
  const tone = TONE[result];
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      className="absolute bottom-3 left-1/2 z-50 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-3 border border-ink-line-strong bg-ink-raised px-4 py-2.5 text-left shadow-[0_12px_32px_-8px_rgba(0,0,0,0.6)] transition-colors duration-400 ease-expo hover:border-bone-faint"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE_EXPO }}
      aria-label="Show game summary"
    >
      <span className={`h-2 w-2 shrink-0 ${tone.bar}`} aria-hidden />
      <span className={`display text-[16px] ${tone.text}`}>{TITLE[result]}</span>
      <span className="hidden truncate text-[12.5px] text-bone-faint sm:inline">{reasonText(result, reason, opponent)}</span>
      <span className="eyebrow shrink-0 text-primary">Summary</span>
    </motion.button>
  );
}
