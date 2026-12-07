'use client';

import { useEffect, type ReactNode } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { EASE_EXPO } from '@/lib/motion';
import { Skeleton } from './Skeleton';

interface CountUpProps {
  value: number;
  /** Prefix "+" for positive numbers. */
  signed?: boolean;
  suffix?: string;
  decimals?: number;
}

/** Number that springs from its previous value to the new one. */
export function CountUp({ value, signed = false, suffix = '', decimals = 0 }: CountUpProps) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => {
    const n = decimals > 0 ? v.toFixed(decimals) : String(Math.round(v));
    return `${signed && v > 0.0001 ? '+' : ''}${n}${suffix}`;
  });
  useEffect(() => {
    const c = animate(mv, value, { duration: 1.4, ease: EASE_EXPO });
    return () => c.stop();
  }, [mv, value]);
  return <motion.span>{text}</motion.span>;
}

interface StatProps {
  label: string;
  /** A number animates; any other node renders as is. */
  value: number | ReactNode;
  signed?: boolean;
  suffix?: string;
  decimals?: number;
  loading?: boolean;
  /** Small line under the number. */
  hint?: ReactNode;
  tone?: 'default' | 'good' | 'bad' | 'primary';
  size?: 'xl' | 'lg' | 'md';
}

const TONES = { default: 'text-bone', good: 'text-good', bad: 'text-bad', primary: 'text-primary' } as const;
const SIZES = { xl: 'text-[56px]', lg: 'text-[44px]', md: 'text-[30px]' } as const;

export function Stat({ label, value, signed, suffix, decimals, loading, hint, tone = 'default', size = 'lg' }: StatProps) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <span className="eyebrow">{label}</span>
      {loading ? (
        <Skeleton className="h-10 w-20" />
      ) : (
        <span className={`display tnum ${SIZES[size]} ${TONES[tone]}`}>
          {typeof value === 'number' ? <CountUp value={value} signed={signed} suffix={suffix} decimals={decimals} /> : value}
        </span>
      )}
      {hint && <span className="text-[12px] text-bone-faint">{hint}</span>}
    </div>
  );
}

/** Row of stats divided by hairlines, framed top and bottom. */
export function StatStrip({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`grid auto-cols-fr grid-flow-col divide-x divide-ink-line border-y border-ink-line py-6 [&>*]:px-6 [&>*:first-child]:pl-0 ${className}`}
    >
      {children}
    </div>
  );
}
