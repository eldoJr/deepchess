'use client';
import { Stat, StatStrip } from '@/components/ui';

interface SessionStripProps {
  items: readonly { label: string; value: number; tone?: 'default' | 'good' | 'bad' | 'primary' }[];
}

/** Hairline-framed session counters. */
export function SessionStrip({ items }: SessionStripProps) {
  return (
    <StatStrip className="mb-12 max-w-[640px]">
      {items.map((i) => (
        <Stat key={i.label} label={i.label} value={i.value} tone={i.tone} size="md" />
      ))}
    </StatStrip>
  );
}
