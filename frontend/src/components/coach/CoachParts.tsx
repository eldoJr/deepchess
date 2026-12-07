'use client';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock } from 'lucide-react';
import { formatTime } from '@/hooks/useGameClock';
import { EASE_EXPO } from '@/lib/motion';
import type { Color } from '@/lib/chess';

export function ClockDisplay({ secs, active, unlimited }: { secs: number; active: boolean; unlimited: boolean }) {
  if (unlimited) {
    return (
      <span className="flex items-center gap-1.5 font-mono text-bone-faint" aria-label="No time limit">
        <Clock size={13} strokeWidth={1.5} />
        <span className="text-[15px]">&infin;</span>
      </span>
    );
  }
  const tone = !active ? 'text-bone-faint' : secs <= 5 ? 'text-bad clock-crit' : secs <= 10 ? 'text-warn clock-warn' : 'text-bone';
  return (
    <span className={`tnum font-mono text-[22px] font-medium leading-none tracking-tight transition-colors duration-400 ease-expo ${tone}`}>
      {formatTime(secs)}
    </span>
  );
}

interface PlayerRowProps {
  name: string;
  meta?: string;
  color: Color;
  /** Accent for the initial badge (bots carry a hex colour). */
  accent?: string;
  secs: number;
  clockActive: boolean;
  unlimited: boolean;
}

export function PlayerRow({ name, meta, color, accent, secs, clockActive, unlimited }: PlayerRowProps) {
  return (
    <div className="relative flex h-12 items-center gap-3">
      <span
        className="relative flex h-7 w-7 shrink-0 items-center justify-center border font-mono text-[12px] font-medium uppercase"
        style={accent ? { color: accent, borderColor: `${accent}66` } : { color: 'rgb(var(--bone-dim))', borderColor: 'rgb(var(--ink-line-strong))' }}
      >
        {name[0]}
        <span
          aria-hidden="true"
          className="absolute -bottom-[3px] -right-[3px] h-2 w-2 border border-ink-line-strong"
          style={{ background: color === 'white' ? 'rgb(var(--bone))' : 'rgb(var(--ink))' }}
        />
      </span>
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="truncate text-[14px] font-medium tracking-tight text-bone">{name}</span>
        {meta && <span className="tnum font-mono text-[12px] text-bone-faint">{meta}</span>}
      </span>
      <ClockDisplay secs={secs} active={clockActive} unlimited={unlimited} />
      <motion.span
        aria-hidden="true"
        className="absolute -bottom-px left-0 h-px w-full origin-left bg-primary"
        initial={false}
        animate={{ scaleX: clockActive ? 1 : 0, opacity: clockActive ? 1 : 0 }}
        transition={{ duration: 0.7, ease: EASE_EXPO }}
      />
    </div>
  );
}

export type StatusKind = 'your-turn' | 'thinking' | 'reviewing' | 'warning' | 'viewing' | 'over' | 'starting';

export function StatusLine({
  kind,
  text,
  moveNumber,
}: {
  kind: StatusKind;
  text: string;
  moveNumber: number;
}) {
  const busy = kind === 'thinking' || kind === 'reviewing' || kind === 'starting';
  const dot = kind === 'your-turn' ? 'bg-good animate-pulse' : kind === 'warning' ? 'bg-bad' : 'bg-bone-faint';
  return (
    <div className="flex h-8 items-center justify-between" role="status" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={`${kind}-${text}`}
          className="flex items-center gap-2"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.35, ease: EASE_EXPO }}
        >
          {busy ? (
            <span className="flex items-center gap-[3px]" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span key={i} className="thinking-dot inline-block h-[3px] w-[3px] bg-primary" style={{ animationDelay: `${i * 0.16}s` }} />
              ))}
            </span>
          ) : (
            <span aria-hidden="true" className={`h-[6px] w-[6px] ${dot}`} />
          )}
          <span className="eyebrow !text-bone-dim">{text}</span>
        </motion.span>
      </AnimatePresence>
      <span className="eyebrow tnum">Move {moveNumber}</span>
    </div>
  );
}
