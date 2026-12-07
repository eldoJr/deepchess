'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useDashboard, type LastGame } from '@/hooks/useDashboard';
import { ShowcaseBoard } from '@/components/board/ShowcaseBoard';
import { EASE_EXPO } from '@/lib/motion';
import { IndexList, IndexRow, Stat, StatStrip } from '@/components/ui';

// ── Helpers ───────────────────────────────────────────────────────────────────

function timeAgo(iso: string): string {
  const hours = Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000);
  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'Yesterday' : `${days}d ago`;
}

function gameResult(g: LastGame): 'W' | 'L' | 'D' {
  if (g.status === 'draw' || g.status === 'active') return 'D';
  const won = (g.status === 'checkmate' && g.playerColor === 'white') || (g.status === 'resigned' && g.playerColor === 'black');
  return won ? 'W' : 'L';
}

const RESULT_TONE: Record<'W' | 'L' | 'D', string> = {
  W: 'text-emerald-400',
  L: 'text-red-400',
  D: 'text-bone-faint',
};

const reveal = (i: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.9, ease: EASE_EXPO, delay: 0.1 + i * 0.07 },
});

// ── Main ──────────────────────────────────────────────────────────────────────

export function HomeHero() {
  const { user } = useAuthStore();
  const { data, loading } = useDashboard();
  const [greeting, setGreeting] = useState('Welcome');
  const [dateLabel, setDateLabel] = useState('');

  useEffect(() => {
    const now = new Date();
    const h = now.getHours();
    setGreeting(h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening');
    setDateLabel(now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }));
  }, []);

  const stats = data?.stats;
  const week = data?.weekPerformance;
  const lastGames = data?.lastGames ?? [];
  const activity = data?.lastActivity;
  const puzzle = data?.dailyPuzzle;
  const losses = lastGames.filter((g) => gameResult(g) === 'L').length;

  return (
    <div className="mx-auto w-full max-w-[1520px] px-12 pb-28 pt-10">
      <motion.header {...reveal(0)} className="mb-14 flex items-center justify-between">
        <span className="eyebrow flex items-center gap-2">
          <span className="h-[5px] w-[5px] animate-pulse bg-emerald-400" />
          Stockfish 16 &mdash; online
        </span>
        <span className="eyebrow">{dateLabel}</span>
      </motion.header>

      <div className="grid items-center gap-16 xl:grid-cols-[minmax(0,1fr)_minmax(0,580px)]">
        {/* ── Left: statement, numbers, index ── */}
        <section>
          <motion.h1 {...reveal(1)} className="display text-[clamp(48px,4.7vw,92px)] text-bone">
            {greeting},
            <br />
            <span className="display-serif text-primary">{user?.username ?? 'player'}</span>
            <span className="text-bone">.</span>
          </motion.h1>
          <motion.p {...reveal(2)} className="mt-7 max-w-[38ch] text-[16px] leading-relaxed text-bone-dim">
            Pick up where you left off. Your engine, coach and training plan are already warmed up.
          </motion.p>

          <motion.div {...reveal(3)} className="mt-14 max-w-[680px]">
            <StatStrip>
              <Stat label="Streak" value={stats?.streakCurrent ?? 0} loading={loading} size="lg" />
              <Stat label="Elo" value={stats?.elo ?? 1200} loading={loading} size="lg" />
              <Stat label="Puzzles" value={Math.round(stats?.puzzleAccuracy ?? 0)} suffix="%" loading={loading} size="lg" />
              <Stat label="Week" value={stats?.eloDeltaWeek ?? 0} signed loading={loading} size="lg" />
            </StatStrip>
          </motion.div>

          <IndexList className="mt-16 max-w-[680px]">
            <IndexRow
              n={1}
              index={5}
              href={activity?.href ?? '/train'}
              title={activity ? `Resume ${activity.type}` : 'Start training'}
              note={activity ? `${activity.detail} · ${activity.progress}% complete` : 'No recent activity. Begin with a puzzle set.'}
              accent
            />
            <IndexRow n={2}
              index={6} href="/play" title="Play a bot" note="Ten opponents from 100 to 3200 Elo." />
            <IndexRow
              n={3}
              index={7}
              href={puzzle ? `/train/puzzles/${puzzle.id}` : '/train/puzzles'}
              title="Daily puzzle"
              note={puzzle ? `Elo ${puzzle.rating} · ${puzzle.themes?.slice(0, 2).join(', ') || 'Tactics'}` : 'Unlimited tactics, rating tracked.'}
            />
            <IndexRow
              n={4}
              index={8}
              href="/train/blunder-shield"
              title="Blunder shield"
              note={losses > 0 ? `${losses} recent ${losses === 1 ? 'loss' : 'losses'} to learn from.` : 'Drill the positions you misjudged.'}
            />
            <IndexRow
              n={5}
              index={9}
              href="/supercoach/today"
              title="Supercoach"
              note={
                week && week.total > 0
                  ? `${week.wins}W ${week.losses}L ${week.draws}D this week · ${week.avgAccuracy}% accuracy`
                  : 'Play a few games to unlock your report.'
              }
            />
          </IndexList>
        </section>

        {/* ── Right: living board ── */}
        <motion.section {...reveal(2)} aria-label="Featured game" className="xl:sticky xl:top-10">
          <ShowcaseBoard />
        </motion.section>
      </div>

      {/* ── Recent games ── */}
      <motion.section {...reveal(9)} className="mt-32">
        <div className="mb-5 flex items-baseline justify-between">
          <h2 className="display text-[36px] text-bone">
            Recent <span className="display-serif text-bone-dim">games</span>
          </h2>
          <Link href="/dashboard" className="eyebrow transition-colors duration-400 hover:text-bone">
            Full history
          </Link>
        </div>

        {loading ? (
          <div className="flex flex-col gap-px">
            {Array.from({ length: 5 }).map((_, i) => (
              <span key={i} className="skeleton block h-11 w-full" />
            ))}
          </div>
        ) : lastGames.length === 0 ? (
          <div className="border-y border-ink-line py-14">
            <p className="display-serif text-[22px] text-bone-dim">The board is quiet.</p>
            <Link href="/play" className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-primary hover:underline">
              Play your first game <ArrowUpRight size={12} strokeWidth={1.5} />
            </Link>
          </div>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-ink-line text-left">
                {['', 'Opponent', 'Opening', 'Moves', 'Accuracy', ''].map((h, i) => (
                  <th key={i} className="eyebrow pb-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lastGames.map((g, i) => {
                const res = gameResult(g);
                return (
                  <motion.tr
                    key={g.id}
                    className="group border-b border-ink-line transition-colors duration-400 hover:bg-surface"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, ease: EASE_EXPO, delay: 0.1 + i * 0.05 }}
                  >
                    <td className="w-10 py-3.5">
                      <span className={`font-mono text-[12px] font-medium ${RESULT_TONE[res]}`}>{res}</span>
                    </td>
                    <td className="py-3.5">
                      <span className="text-[15px] font-medium capitalize tracking-tight text-bone">{g.botId}</span>
                      <span className="ml-3 text-[11px] text-bone-faint">{timeAgo(g.createdAt)}</span>
                    </td>
                    <td className="max-w-[200px] truncate py-3.5 text-[14px] text-bone-dim">{g.opening}</td>
                    <td className="tnum py-3.5 font-mono text-[14px] text-bone-dim">{g.movesCount}</td>
                    <td className="py-3.5">
                      {g.accuracy != null ? (
                        <span className="flex items-center gap-3">
                          <span className="relative block h-px w-16 bg-ink-line-strong">
                            <motion.span
                              className="absolute inset-y-0 left-0 block h-px w-full origin-left"
                              style={{ background: g.accuracy >= 85 ? '#34d399' : g.accuracy >= 70 ? 'rgb(var(--primary))' : '#f87171' }}
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: g.accuracy / 100 }}
                              transition={{ duration: 1.2, ease: EASE_EXPO, delay: 0.3 + i * 0.05 }}
                            />
                          </span>
                          <span className="tnum font-mono text-[11px] text-bone-dim">{Math.round(g.accuracy)}%</span>
                        </span>
                      ) : (
                        <span className="text-bone-faint">&mdash;</span>
                      )}
                    </td>
                    <td className="py-3.5 text-right">
                      <Link
                        href={`/analysis?game=${g.id}`}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-bone-faint opacity-0 transition-all duration-400 group-hover:opacity-100 hover:text-primary focus-visible:opacity-100"
                      >
                        Review <ArrowUpRight size={11} strokeWidth={1.5} />
                      </Link>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        )}
      </motion.section>
    </div>
  );
}
