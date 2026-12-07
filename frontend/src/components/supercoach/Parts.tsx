'use client';
import Link from 'next/link';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { Button, Stat, StatStrip } from '@/components/ui';
import type { useDashboard } from '@/hooks/useDashboard';
import { relativeDay, type LocalSnapshot } from './useSupercoach';

export function Crumb() {
  return (
    <Link
      href="/supercoach"
      className="mb-8 inline-flex items-center gap-2 text-[13px] text-bone-faint transition-colors duration-400 ease-expo hover:text-bone"
    >
      <ArrowLeft size={14} strokeWidth={1.5} /> Supercoach
    </Link>
  );
}

interface NoticeProps {
  title: string;
  body: string;
  onRetry?: () => void;
  retrying?: boolean;
}

/** Inline, non-blocking failure note with a way forward. */
export function Notice({ title, body, onRetry, retrying }: NoticeProps) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-6 border-y border-ink-line py-5">
      <div className="min-w-0">
        <p className="display-serif text-[22px] leading-tight text-bone-dim">{title}</p>
        <p className="mt-1.5 max-w-[56ch] text-[13.5px] leading-relaxed text-bone-faint">{body}</p>
      </div>
      {onRetry && (
        <Button size="sm" loading={retrying} icon={<RefreshCw size={14} strokeWidth={1.5} />} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

interface HeadlineStatsProps {
  dash: ReturnType<typeof useDashboard>;
  local: LocalSnapshot | null;
}

/** Four headline numbers: live from the server, or from games on this device when it is unreachable. */
export function HeadlineStats({ dash, local }: HeadlineStatsProps) {
  const { data, loading } = dash;
  if (data) {
    const { stats, weekPerformance: week } = data;
    return (
      <StatStrip>
        <Stat label="Rating" value={stats.elo} hint={`${stats.eloDeltaWeek >= 0 ? '+' : ''}${stats.eloDeltaWeek} this week`} />
        <Stat label="Games this week" value={week.total} hint={`${week.wins}W ${week.losses}L ${week.draws}D`} />
        <Stat label="Accuracy" value={Math.round(week.avgAccuracy)} suffix="%" hint="this week" />
        <Stat label="Streak" value={stats.streakCurrent} hint="days in a row" />
      </StatStrip>
    );
  }
  if (loading || !local) {
    return (
      <StatStrip>
        {['Rating', 'Games', 'Accuracy', 'Streak'].map((l) => (
          <Stat key={l} label={l} value={0} loading />
        ))}
      </StatStrip>
    );
  }
  return (
    <StatStrip>
      <Stat label="Saved games" value={local.games} hint="on this device" />
      <Stat label="Won" value={local.wins} tone="good" />
      <Stat label="Lost" value={local.losses} />
      <Stat label="Last played" value={<span className="text-[30px]">{relativeDay(local.lastPlayed)}</span>} />
    </StatStrip>
  );
}
