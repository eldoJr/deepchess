'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { EASE_EXPO } from '@/lib/motion';

interface IndexListProps {
  children: ReactNode;
  className?: string;
}

/** Numbered editorial list. Rows draw a hairline that sweeps in on hover. */
export function IndexList({ children, className = '' }: IndexListProps) {
  return (
    <ul className={className}>
      {children}
      <li className="border-t border-ink-line" aria-hidden="true" />
    </ul>
  );
}

interface IndexRowProps {
  n: number;
  href?: string;
  onClick?: () => void;
  title: string;
  note?: ReactNode;
  /** Right-aligned metadata (rating, count, tag). */
  meta?: ReactNode;
  accent?: boolean;
  /** Entrance order. */
  index?: number;
  size?: 'lg' | 'md';
  disabled?: boolean;
}

export function IndexRow({ n, href, onClick, title, note, meta, accent, index = 0, size = 'lg', disabled }: IndexRowProps) {
  const body = (
    <>
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-[-1px] h-px origin-left scale-x-0 bg-primary transition-transform duration-600 ease-expo group-hover:scale-x-100 group-focus-visible:scale-x-100"
      />
      <span className="tnum w-6 shrink-0 font-mono text-[12px] text-bone-faint">{String(n).padStart(2, '0')}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-1 transition-transform duration-600 ease-expo group-hover:translate-x-1.5">
        <span className={`display ${size === 'lg' ? 'text-[26px]' : 'text-[20px]'} ${accent ? 'text-primary' : 'text-bone'}`}>
          {title}
        </span>
        {note && <span className="truncate text-[14px] text-bone-faint">{note}</span>}
      </span>
      {meta && <span className="shrink-0 text-right">{meta}</span>}
      <ArrowUpRight
        size={20}
        strokeWidth={1.25}
        className="shrink-0 -translate-x-1 translate-y-1 text-bone-faint opacity-0 transition-all duration-600 ease-expo group-hover:translate-x-0 group-hover:translate-y-0 group-hover:text-primary group-hover:opacity-100"
      />
    </>
  );
  const cls = `group relative flex w-full items-center gap-5 border-t border-ink-line ${
    size === 'lg' ? 'py-5' : 'py-4'
  } text-left ${disabled ? 'pointer-events-none opacity-40' : ''}`;

  return (
    <motion.li
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: EASE_EXPO, delay: 0.1 + index * 0.05 }}
    >
      {href ? (
        <Link href={href} className={cls} aria-disabled={disabled || undefined}>
          {body}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={cls} disabled={disabled}>
          {body}
        </button>
      )}
    </motion.li>
  );
}
