'use client';

import { useMemo } from 'react';
import { Stat, StatStrip } from '@/components/ui';
import type { DashboardSummary } from '@/hooks/useDashboard';
import { useLibraryStore, type LibraryGame } from '@/store/libraryStore';
import { usePuzzleStore, useStoreReady } from '@/store/puzzleStore';

const DAY = 86_400_000;

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** Consecutive days with activity, counting back from today (or yesterday if today is still empty). */
function localStreak(dates: readonly string[]): { days: number; today: boolean } {
  const active = new Set(dates.map((iso) => dayKey(new Date(iso))));
  const now = new Date();
  const today = active.has(dayKey(now));
  let cursor = today ? now.getTime() : now.getTime() - DAY;
  let days = 0;
  while (active.has(dayKey(new Date(cursor)))) {
    days += 1;
    cursor -= DAY;
  }
  return { days, today };
}

function outcome(g: LibraryGame): 'W' | 'L' | 'D' | null {
  if (!g.playerColor || g.result === '*') return null;
  if (g.result === '1/2-1/2') return 'D';
  return (g.result === '1-0') === (g.playerColor === 'white') ? 'W' : 'L';
}

interface HeroStatsProps {
  data: DashboardSummary | null;
  loading: boolean;
}

/**
 * The four numbers under the greeting. Server data wins when present;
 * otherwise everything is computed from games and puzzles saved on this device.
 */
export function HeroStats({ data, loading }: HeroStatsProps) {
  const ready = useStoreReady();
  const games = useLibraryStore((s) => s.games);
  const attempts = usePuzzleStore((s) => s.attempts);
  const puzzleRating = usePuzzleStore((s) => s.rating);

  const local = useMemo(() => {
    const since = Date.now() - 7 * DAY;
    const week = games.filter((g) => new Date(g.createdAt).getTime() >= since);
    const tally = { W: 0, L: 0, D: 0 };
    for (const g of week) {
      const o = outcome(g);
      if (o) tally[o] += 1;
    }
    const solved = attempts.filter((a) => a.solved).length;
    return {
      streak: localStreak([...games.map((g) => g.createdAt), ...attempts.map((a) => a.date)]),
      weekGames: week.length,
      tally,
      solved,
      accuracy: attempts.length ? Math.round((solved / attempts.length) * 100) : null,
    };
  }, [games, attempts]);

  const busy = loading || !ready;
  const stats = data?.stats;
  const week = data?.weekPerformance;

  // Streak: the longer of server and device, so offline practice still counts.
  const streak = Math.max(stats?.streakCurrent ?? 0, local.streak.days);
  const streakHint =
    streak === 0 ? 'Start one today' : local.streak.today ? 'Active today' : 'Play to keep it';

  // Elo: only shown when the server has rated games; never a placeholder number.
  const rated = (data?.lastGames.length ?? 0) > 0 || (week?.total ?? 0) > 0;
  const elo = stats && rated ? stats.elo : null;
  const delta = stats?.eloDeltaWeek ?? 0;
  const eloHint =
    elo === null ? 'No rated games' : delta === 0 ? 'Steady this week' : `${delta > 0 ? '+' : '\u2212'}${Math.abs(delta)} this week`;

  // Puzzles: the device rating is live; accuracy falls back to the server's figure.
  const accuracy = local.accuracy ?? (stats?.puzzleAccuracy ? Math.round(stats.puzzleAccuracy) : null);
  const puzzlesStarted = attempts.length > 0;
  const puzzleHint = puzzlesStarted
    ? `${accuracy ?? 0}% \u00b7 ${local.solved} solved`
    : 'Not started';

  // Week: server totals when available, otherwise games saved on this device.
  const weekGames = week?.total ?? local.weekGames;
  const w = week ? { W: week.wins, L: week.losses, D: week.draws } : local.tally;
  const weekHint = weekGames === 0 ? 'Nothing yet' : `${w.W}W \u00b7 ${w.L}L \u00b7 ${w.D}D`;

  return (
    <StatStrip>
      <Stat label="Streak" value={streak} unit={streak === 1 ? 'day' : 'days'} hint={streakHint} loading={busy} />
      <Stat
        label="Elo"
        value={elo}
        hint={<span className={delta > 0 ? 'text-good' : delta < 0 ? 'text-bad' : undefined}>{eloHint}</span>}
        loading={busy}
      />
      <Stat label="Puzzles" value={puzzlesStarted ? puzzleRating : null} hint={puzzleHint} loading={busy} />
      <Stat label="This week" value={weekGames} unit={weekGames === 1 ? 'game' : 'games'} hint={weekHint} loading={busy} />
    </StatStrip>
  );
}
