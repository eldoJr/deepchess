'use client';

import Link from 'next/link';
import {
  ArrowRight, BookOpen, Swords, Target, BrainCircuit,
  TrendingUp, Clock, Flame, Zap, BarChart2, Star,
  AlertTriangle, ChevronRight,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useDashboard, type LastGame } from '@/hooks/useDashboard';

// ── Helpers ───────────────────────────────────────────────────────────────────

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return 'Just now';
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'Yesterday';
  return `${d}d ago`;
}

function gameResult(g: LastGame): 'W' | 'L' | 'D' {
  if (g.status === 'draw') return 'D';
  if (g.status === 'active') return 'D';
  const won =
    (g.status === 'checkmate' && g.playerColor === 'white') ||
    (g.status === 'resigned' && g.playerColor === 'black');
  return won ? 'W' : 'L';
}

const RESULT_STYLE: Record<string, string> = {
  W: 'text-emerald-400 bg-emerald-400/10',
  L: 'text-red-400 bg-red-400/10',
  D: 'text-zinc-400 bg-zinc-400/10',
};

// ── Skeleton ──────────────────────────────────────────────────────────────────

function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-[#1a1a1a] rounded-lg ${className}`} />;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <span className="w-0.5 h-4 bg-[#e8400c]" />
      <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">{children}</span>
    </div>
  );
}

function StatPill({
  icon: Icon, value, label, loading,
}: { icon: React.ElementType; value: string; label: string; loading?: boolean }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 bg-[#111] border border-[#1f1f1f] rounded-xl">
      <Icon size={14} strokeWidth={1.75} className="text-[#e8400c] shrink-0" />
      <div>
        {loading
          ? <Skeleton className="h-4 w-12 mb-1" />
          : <p className="text-sm font-bold text-zinc-100 leading-none font-mono">{value}</p>
        }
        <p className="text-[10px] text-zinc-600 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

export function HomeHero() {
  const { user } = useAuthStore();
  const { data, loading } = useDashboard();

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const stats = data?.stats;
  const week = data?.weekPerformance;
  const lastGames = data?.lastGames ?? [];
  const activity = data?.lastActivity;
  const puzzle = data?.dailyPuzzle;

  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[1400px] mx-auto">

      {/* ── Brand bar ── */}
      <div className="flex items-center justify-between mb-10">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="DeepChess" width={28} height={28} className="rounded opacity-80" style={{ background: '#0a0a0a' }} />
          <span className="text-xs font-bold tracking-[0.2em] uppercase text-zinc-600">
            Deep<span className="text-[#e8400c]">Chess</span>
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[10px] text-zinc-600 font-medium">Stockfish 16 · Online</span>
        </div>
      </div>

      {/* ── Greeting ── */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-zinc-100 tracking-tight">
          {greeting}, <span className="text-zinc-100">{user?.username ?? 'Player'}</span>
          <span className="text-[#e8400c]">.</span>
        </h1>
        <p className="text-sm text-zinc-600 mt-1.5">Here's where you left off and what's waiting for you today.</p>
      </div>

      {/* ── Quick stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-10">
        <StatPill icon={Flame}      value={String(stats?.streakCurrent ?? 0)}                    label="Day streak"      loading={loading} />
        <StatPill icon={Star}       value={String(stats?.elo ?? 1200)}                           label="Current Elo"     loading={loading} />
        <StatPill icon={Target}     value={`${Math.round(stats?.puzzleAccuracy ?? 0)}%`}         label="Puzzle accuracy" loading={loading} />
        <StatPill icon={TrendingUp} value={`${(stats?.eloDeltaWeek ?? 0) >= 0 ? '+' : ''}${stats?.eloDeltaWeek ?? 0}`} label="Elo this week" loading={loading} />
      </div>

      {/* ── Row 1: Last action + Opening Trainer ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">

        {/* Last action */}
        <div>
          <SectionLabel>Continue where you left off</SectionLabel>
          {loading ? (
            <Skeleton className="h-36 w-full" />
          ) : activity ? (
            <Link
              href={activity.href}
              className="group flex flex-col gap-4 p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl hover:border-[#e8400c]/30 hover:bg-[#111] transition-all"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#e8400c]/10 border border-[#e8400c]/20 flex items-center justify-center shrink-0">
                    <BookOpen size={16} strokeWidth={1.75} className="text-[#e8400c]" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-zinc-100">{activity.type}</p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">{activity.detail}</p>
                  </div>
                </div>
                <ChevronRight size={14} strokeWidth={1.75} className="text-zinc-700 group-hover:text-[#e8400c] transition-colors mt-0.5" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] text-zinc-600">Progress</span>
                  <span className="text-[10px] font-bold text-[#e8400c] font-mono">{activity.progress}%</span>
                </div>
                <div className="h-1 bg-[#1a1a1a] rounded-full overflow-hidden">
                  <div className="h-full bg-[#e8400c] rounded-full" style={{ width: `${activity.progress}%` }} />
                </div>
              </div>
              <span className="text-[11px] font-semibold text-[#e8400c] group-hover:underline">Resume training →</span>
            </Link>
          ) : (
            <div className="flex flex-col gap-3 p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl">
              <p className="text-xs text-zinc-500">No recent activity yet.</p>
              <Link href="/train" className="text-[11px] font-semibold text-[#e8400c] hover:underline">Start training →</Link>
            </div>
          )}
        </div>

        {/* Opening Trainer */}
        <div>
          <SectionLabel>Opening Trainer</SectionLabel>
          <div className="flex flex-col gap-4 p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 shrink-0 rounded-lg overflow-hidden border border-[#2a2a2a]">
                <div className="grid grid-cols-4 grid-rows-4 w-full h-full">
                  {Array.from({ length: 16 }).map((_, i) => {
                    const r = Math.floor(i / 4), c = i % 4;
                    return <div key={i} style={{ background: (r + c) % 2 === 0 ? '#f0d9b5' : '#b58863' }} />;
                  })}
                </div>
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <p className="text-sm font-bold text-zinc-100 leading-tight">Build a rock-solid repertoire.</p>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  18 openings for both colours, drilled move by move with a coach on every line.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/train/openings" className="flex-1 h-9 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center justify-center gap-2 rounded-lg transition-colors">
                Train Openings <ArrowRight size={12} strokeWidth={2} />
              </Link>
              <Link href="/openings" className="h-9 px-4 border border-[#2a2a2a] hover:border-zinc-600 text-zinc-400 hover:text-zinc-100 text-xs font-medium flex items-center rounded-lg transition-colors">
                Explorer
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* ── Last 5 games ── */}
      <div className="mb-4">
        <SectionLabel>Last 5 games</SectionLabel>
        <div className="bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-4 flex flex-col gap-2">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : lastGames.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-xs text-zinc-600">No games played yet.</p>
              <Link href="/play" className="text-[11px] text-[#e8400c] font-semibold hover:underline mt-1 inline-block">Play your first game →</Link>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#1a1a1a]">
                  {['Result', 'Opponent', 'Opening', 'Moves', 'Accuracy', ''].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-[9px] font-bold uppercase tracking-widest text-zinc-700 first:pl-5 last:pr-5">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lastGames.map((g, i) => {
                  const res = gameResult(g);
                  return (
                    <tr key={g.id} className={`hover:bg-[#131313] transition-colors group ${i < lastGames.length - 1 ? 'border-b border-[#141414]' : ''}`}>
                      <td className="pl-5 py-3">
                        <span className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-[10px] font-bold ${RESULT_STYLE[res]}`}>{res}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-medium text-zinc-300 capitalize">{g.botId}</span>
                        <span className="block text-[10px] text-zinc-700">{timeAgo(g.createdAt)}</span>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-zinc-500 max-w-[140px] truncate">{g.opening}</td>
                      <td className="px-4 py-3 text-xs font-mono text-zinc-500">{g.movesCount}</td>
                      <td className="px-4 py-3">
                        {g.accuracy != null ? (
                          <div className="flex items-center gap-2">
                            <div className="w-14 h-1 bg-[#1a1a1a] rounded-full overflow-hidden">
                              <div className="h-full rounded-full" style={{
                                width: `${g.accuracy}%`,
                                background: g.accuracy >= 85 ? '#10b981' : g.accuracy >= 70 ? '#e8400c' : '#ef4444',
                              }} />
                            </div>
                            <span className="text-[10px] font-mono text-zinc-500">{Math.round(g.accuracy)}%</span>
                          </div>
                        ) : <span className="text-[10px] text-zinc-700">—</span>}
                      </td>
                      <td className="pr-5 py-3 text-right">
                        <Link href={`/analysis?game=${g.id}`} className="text-[10px] text-zinc-700 hover:text-[#e8400c] font-medium transition-colors opacity-0 group-hover:opacity-100">
                          Review →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* ── Big action cards ── */}
      <div className="mt-8">
        <SectionLabel>Your arena</SectionLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">

          {/* Recent performance */}
          <div className="flex flex-col gap-4 p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl hover:border-[#e8400c]/20 transition-all group">
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-[#1a1a1a] flex items-center justify-center">
                <BarChart2 size={16} strokeWidth={1.75} className="text-[#e8400c]" />
              </div>
              <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-700">This week</span>
            </div>
            <div>
              <p className="text-lg font-bold text-zinc-100">Recent Performance</p>
              {loading ? <Skeleton className="h-3 w-40 mt-2" /> : (
                <p className="text-[11px] text-zinc-600 mt-1 leading-relaxed">
                  {week?.total ?? 0} games · {week?.wins ?? 0}W {week?.losses ?? 0}L {week?.draws ?? 0}D · avg {week?.avgAccuracy ?? 0}%
                </p>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 py-3 border-y border-[#1a1a1a]">
              {loading
                ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-8" />)
                : [
                    [String(week?.wins ?? 0), 'Wins'],
                    [String(week?.losses ?? 0), 'Losses'],
                    [`${week?.avgAccuracy ?? 0}%`, 'Accuracy'],
                  ].map(([v, l]) => (
                    <div key={l} className="flex flex-col items-center gap-0.5">
                      <span className="text-base font-bold text-zinc-100 font-mono">{v}</span>
                      <span className="text-[9px] text-zinc-700 uppercase tracking-wide">{l}</span>
                    </div>
                  ))
              }
            </div>
            <Link href="/supercoach/report" className="h-9 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center justify-center gap-2 rounded-lg transition-colors">
              Review with Coach <BrainCircuit size={12} strokeWidth={2} />
            </Link>
          </div>

          {/* Daily puzzle */}
          <div className="flex flex-col gap-4 p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl hover:border-[#e8400c]/20 transition-all">
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-[#1a1a1a] flex items-center justify-center">
                <Target size={16} strokeWidth={1.75} className="text-[#e8400c]" />
              </div>
              <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded-full">
                <span className="w-1 h-1 rounded-full bg-emerald-500" />Daily
              </span>
            </div>
            <div>
              <p className="text-lg font-bold text-zinc-100">Daily Puzzle</p>
              {loading ? <Skeleton className="h-3 w-36 mt-2" /> : (
                <p className="text-[11px] text-zinc-600 mt-1 leading-relaxed">
                  {puzzle ? `Elo ${puzzle.rating} · ${puzzle.themes?.slice(0, 2).join(', ') || 'Tactics'}` : 'No daily puzzle set yet.'}
                </p>
              )}
            </div>
            <div className="w-full aspect-square max-h-28 rounded-lg overflow-hidden border border-[#2a2a2a]">
              <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
                {Array.from({ length: 64 }).map((_, i) => {
                  const r = Math.floor(i / 8), c = i % 8;
                  return <div key={i} style={{ background: (r + c) % 2 === 0 ? '#f0d9b5' : '#b58863' }} />;
                })}
              </div>
            </div>
            <Link
              href={puzzle ? `/train/puzzles/${puzzle.id}` : '/train/puzzles'}
              className="h-9 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center justify-center gap-2 rounded-lg transition-colors"
            >
              Solve Puzzle <Target size={12} strokeWidth={2} />
            </Link>
          </div>

          {/* Quick game */}
          <div className="flex flex-col gap-4 p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl hover:border-[#e8400c]/20 transition-all">
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-[#1a1a1a] flex items-center justify-center">
                <Swords size={16} strokeWidth={1.75} className="text-[#e8400c]" />
              </div>
              <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-700">vs AI</span>
            </div>
            <div>
              <p className="text-lg font-bold text-zinc-100">Quick Game</p>
              <p className="text-[11px] text-zinc-600 mt-1 leading-relaxed">Pick your opponent, time control, and colour.</p>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[['1+0', 'Bullet'], ['3+2', 'Blitz'], ['10+0', 'Rapid']].map(([tc, label]) => (
                <Link key={tc} href={`/play?tc=${tc}`} className="flex flex-col items-center gap-0.5 py-2.5 bg-[#161616] hover:bg-[#1e1e1e] border border-[#222] hover:border-[#e8400c]/30 rounded-lg transition-all">
                  <span className="text-xs font-bold text-zinc-200 font-mono">{tc}</span>
                  <span className="text-[9px] text-zinc-600">{label}</span>
                </Link>
              ))}
            </div>
            <Link href="/play" className="h-9 border border-[#2a2a2a] hover:border-[#e8400c]/50 hover:bg-[#e8400c]/5 text-zinc-300 hover:text-[#e8400c] text-xs font-semibold flex items-center justify-center gap-2 rounded-lg transition-all">
              All opponents <Swords size={12} strokeWidth={2} />
            </Link>
          </div>

          {/* Blunder shield */}
          <div className="flex flex-col gap-4 p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl hover:border-amber-500/20 transition-all">
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-[#1a1a1a] flex items-center justify-center">
                <AlertTriangle size={16} strokeWidth={1.75} className="text-amber-500" />
              </div>
              {loading ? <Skeleton className="h-5 w-14" /> : (
                <span className="text-[9px] font-bold uppercase tracking-widest text-amber-600 bg-amber-500/10 px-2 py-1 rounded-full">
                  {lastGames.filter(g => gameResult(g) === 'L').length} losses
                </span>
              )}
            </div>
            <div>
              <p className="text-lg font-bold text-zinc-100">Blunder Shield</p>
              <p className="text-[11px] text-zinc-600 mt-1 leading-relaxed">Drill the positions where you went wrong. Trained on your losses.</p>
            </div>
            <Link href="/train/blunder-shield" className="h-9 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 hover:border-amber-500/40 text-amber-400 text-xs font-semibold flex items-center justify-center gap-2 rounded-lg transition-all">
              Fix my blunders <AlertTriangle size={12} strokeWidth={2} />
            </Link>
          </div>

          {/* Supercoach today */}
          <div className="flex flex-col gap-4 p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl hover:border-[#e8400c]/20 transition-all">
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-[#1a1a1a] flex items-center justify-center">
                <BrainCircuit size={16} strokeWidth={1.75} className="text-[#e8400c]" />
              </div>
              <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-700">AI Coach</span>
            </div>
            <div>
              <p className="text-lg font-bold text-zinc-100">Supercoach Today</p>
              {loading ? <Skeleton className="h-3 w-48 mt-2" /> : (
                <p className="text-[11px] text-zinc-600 mt-1 leading-relaxed">
                  {week && week.total > 0
                    ? `${week.wins}W ${week.losses}L this week · avg accuracy ${week.avgAccuracy}%`
                    : 'Play some games to get your coaching report.'}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 py-2.5 px-3 bg-[#161616] rounded-lg border border-[#1f1f1f]">
              <Zap size={11} strokeWidth={2} className="text-[#e8400c] shrink-0" />
              <span className="text-[10px] text-zinc-500 italic">"Your endgame conversion rate is your biggest lever right now."</span>
            </div>
            <Link href="/supercoach/today" className="h-9 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center justify-center gap-2 rounded-lg transition-colors">
              Open Supercoach <BrainCircuit size={12} strokeWidth={2} />
            </Link>
          </div>

          {/* Elo tracker */}
          <div className="flex flex-col gap-4 p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl hover:border-[#e8400c]/20 transition-all">
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-[#1a1a1a] flex items-center justify-center">
                <Star size={16} strokeWidth={1.75} className="text-[#e8400c]" />
              </div>
              <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-700">Rating</span>
            </div>
            <div>
              <p className="text-lg font-bold text-zinc-100">Elo Tracker</p>
              {loading ? <Skeleton className="h-5 w-32 mt-2" /> : (
                <p className="text-[11px] text-zinc-600 mt-1">
                  <span className="text-zinc-300 font-bold font-mono text-base">{stats?.elo ?? 1200}</span>
                  <span className={`font-semibold ml-2 ${(stats?.eloDeltaWeek ?? 0) >= 0 ? 'text-emerald-500' : 'text-red-400'}`}>
                    {(stats?.eloDeltaWeek ?? 0) >= 0 ? '↑' : '↓'} {Math.abs(stats?.eloDeltaWeek ?? 0)}
                  </span>
                  <span className="text-zinc-700 ml-1">this week</span>
                </p>
              )}
            </div>
            <div className="flex items-end gap-1 h-10">
              {Array.from({ length: 11 }).map((_, i) => (
                <div key={i} className="flex-1 rounded-sm" style={{
                  height: `${30 + i * 7}%`,
                  background: i === 10 ? '#e8400c' : '#1f1f1f',
                }} />
              ))}
            </div>
            <Link href="/dashboard" className="h-9 border border-[#2a2a2a] hover:border-zinc-600 text-zinc-400 hover:text-zinc-100 text-xs font-semibold flex items-center justify-center gap-2 rounded-lg transition-all">
              Full history <Clock size={12} strokeWidth={2} />
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}
