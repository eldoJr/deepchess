'use client';

import { useId } from 'react';
import { motion } from 'framer-motion';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  size?: 'sm' | 'md';
  className?: string;
}

/** Radio group with a spring-animated pill. */
export function Segmented<T extends string>({ options, value, onChange, label, size = 'md', className = '' }: SegmentedProps<T>) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className={`inline-flex flex-wrap gap-1 ${className}`}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`relative ${size === 'sm' ? 'h-7 px-2.5 text-[11px]' : 'h-9 px-3.5 text-[12.5px]'} font-medium tracking-tight transition-colors duration-400 ease-expo ${
              on ? 'text-ink' : 'text-bone-faint hover:text-bone'
            }`}
          >
            {on ? (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 bg-bone"
                transition={{ type: 'spring', stiffness: 520, damping: 40 }}
              />
            ) : (
              <span className="absolute inset-0 border border-ink-line" />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
