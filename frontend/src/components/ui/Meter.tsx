'use client';

import { motion } from 'framer-motion';
import { EASE_EXPO } from '@/lib/motion';

interface MeterProps {
  /** 0..1 */
  value: number;
  color?: string;
  className?: string;
  delay?: number;
  label?: string;
}

/** 1px progress line that draws in from the left. */
export function Meter({ value, color = 'rgb(var(--primary))', className = '', delay = 0, label }: MeterProps) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      className={`relative block h-px bg-ink-line-strong ${className}`}
    >
      <motion.span
        className="absolute inset-y-0 left-0 block h-px w-full origin-left"
        style={{ background: color }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: v }}
        transition={{ duration: 1.2, ease: EASE_EXPO, delay }}
      />
    </span>
  );
}
