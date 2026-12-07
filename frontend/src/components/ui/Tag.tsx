import type { ReactNode } from 'react';

const TONES = {
  default: 'border-ink-line text-bone-faint',
  primary: 'border-primary/40 text-primary',
  good: 'border-good/40 text-good',
  bad: 'border-bad/40 text-bad',
  warn: 'border-warn/40 text-warn',
} as const;

export function Tag({ children, tone = 'default' }: { children: ReactNode; tone?: keyof typeof TONES }) {
  return (
    <span className={`inline-flex h-6 items-center border px-2 font-mono text-[10px] uppercase tracking-label ${TONES[tone]}`}>
      {children}
    </span>
  );
}
