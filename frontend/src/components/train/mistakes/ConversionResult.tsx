'use client';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui';
import { EASE_EXPO } from '@/lib/motion';
import type { ConversionStatus } from './useConversionGame';

interface ConversionResultProps {
  status: Exclude<ConversionStatus, 'playing'>;
  reason: string | null;
  plies: number;
  /** Final advantage in pawns for the user. */
  advantage: number;
  onRetry: () => void;
  onTakeBack: () => void;
  onPickAnother: () => void;
}

/** Overlay that animates in over the board when the play-out ends. */
export function ConversionResult({ status, reason, plies, advantage, onRetry, onTakeBack, onPickAnother }: ConversionResultProps) {
  const won = status === 'converted';
  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center bg-ink/85 p-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, ease: EASE_EXPO }}
      role="alertdialog"
      aria-label={won ? 'Converted' : 'Slipped'}
    >
      <motion.div
        className="w-full max-w-[360px]"
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.8, ease: EASE_EXPO, delay: 0.1 }}
      >
        <span className="eyebrow">{won ? 'Position won' : 'Win lost'}</span>
        <p className={`display mt-3 text-[64px] ${won ? 'text-good' : 'text-bad'}`}>{won ? 'Converted.' : 'Slipped.'}</p>
        <p className="mt-3 text-[14px] leading-relaxed text-bone-dim">
          {won
            ? 'You kept the advantage and finished the job.'
            : `${reason ?? 'The advantage fell away'}. Look at the last move and find the stronger plan.`}
        </p>
        <p className="tnum mt-5 border-t border-ink-line pt-4 font-mono text-[12px] text-bone-faint">
          {plies} plies played · {advantage >= 0 ? '+' : '\u2212'}
          {Math.abs(advantage).toFixed(2)} at the end
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant="primary" onClick={onRetry} autoFocus>
            Retry from the start
          </Button>
          {!won && (
            <Button variant="secondary" onClick={onTakeBack}>
              Take back a move
            </Button>
          )}
          <Button variant="ghost" onClick={onPickAnother}>
            Pick another
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}
