import type { MinedPosition, PositionStats } from './types';

const DAY_MS = 86_400_000;

export const FRESH_STATS: PositionStats = { attempts: 0, successes: 0, lastSeen: null, intervalDays: 0, dueAt: 0 };

/** Success doubles the interval (first success: one day). Failure resets it to zero. */
export function nextStats(prev: PositionStats | undefined, success: boolean, now: number): PositionStats {
  const base = prev ?? FRESH_STATS;
  const intervalDays = success ? Math.max(1, base.intervalDays * 2) : 0;
  return {
    attempts: base.attempts + 1,
    successes: base.successes + (success ? 1 : 0),
    lastSeen: now,
    intervalDays,
    dueAt: now + intervalDays * DAY_MS,
  };
}

export function isDue(stats: PositionStats | undefined, now: number): boolean {
  return (stats?.dueAt ?? 0) <= now;
}

/** Most overdue first; ties go to the costliest mistake. */
export function dueOrder(
  positions: readonly MinedPosition[],
  stats: Readonly<Record<string, PositionStats>>,
  now: number,
): MinedPosition[] {
  return [...positions].sort((a, b) => {
    const da = stats[a.id]?.dueAt ?? 0;
    const db = stats[b.id]?.dueAt ?? 0;
    const dueA = da <= now;
    const dueB = db <= now;
    if (dueA !== dueB) return dueA ? -1 : 1;
    if (da !== db) return da - db;
    return b.loss - a.loss;
  });
}
