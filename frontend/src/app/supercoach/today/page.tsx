'use client';

import { useEffect, useState } from 'react';
import { useDashboard } from '@/hooks/useDashboard';
import { apiClient } from '@/lib/api/client';
import { CalendarDays, TrendingUp, TrendingDown, Minus, BrainCircuit, Zap, Loader2 } from 'lucide-react';
import Link from 'next/link';

function Sk({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-[#1a1a1a] rounded-lg ${className}`} />;
}

function StatCard({ label, value, sub, positive }: { label: string; value: string; sub?: string; positive?: boolean }) {
  return (
    <div className="p-4 bg-[#0f0f0f] border border-[#1f1f1f] rounded-xl flex flex-col gap-1">
      <span className="text-[10px] text-zinc-600 uppercase tracking-widest font-semibold">{label}</span>
      <span className="text-2xl font-bold text-zinc-100 font-mono">{value}</span>
      {sub && (
        <span className={`text-[11px] font-medium flex items-center gap-1 ${positive === true ? 'text-emerald-400' : positive === false ? 'text-red-400' : 'text-zinc-500'}`}>
          {positive === true ? <TrendingUp size={11} /> : positive === false ? <TrendingDown size={11} /> : <Minus size={11} />}
          {sub}
        </span>
      )}
    </div>
  );
}

export default function SupercoachTodayPage() {
  const { data, loading } = useDashboard();
  const stats = data?.stats;
  const week = data?.weekPerformance;

  const [insight, setInsight] = useState<string | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);

  useEffect(() => {
    if (!data) return;
    setInsightLoading(true);
    apiClient.post<{ insight: string }>('/chat/supercoach/insight', {})
      .then((r) => setInsight(r.insight))
      .catch(() => setInsight(null))
      .finally(() => setInsightLoading(false));
  }, [data]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[1000px] mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Supercoach</span>
        </div>
        <div className="flex items-center gap-3">
          <CalendarDays size={20} strokeWidth={1.5} className="text-[#e8400c]" />
          <h1 className="text-2xl font-bold text-zinc-100">Today</h1>
        </div>
        <p className="text-sm text-zinc-600 mt-1">Your performance scored against your 30-day baseline.</p>
      </div>

      {/* Stats grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {Array.from({ length: 4 }).map((_, i) => <Sk key={i} className="h-24" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <StatCard label="Elo"          value={String(stats?.elo ?? 1200)}                                                sub={`${(stats?.eloDeltaWeek ?? 0) >= 0 ? '+' : ''}${stats?.eloDeltaWeek ?? 0} this week`} positive={(stats?.eloDeltaWeek ?? 0) >= 0} />
          <StatCard label="Games"        value={String(week?.total ?? 0)}                                                  sub={`${week?.wins ?? 0}W ${week?.losses ?? 0}L ${week?.draws ?? 0}D`} />
          <StatCard label="Avg Accuracy" value={`${week?.avgAccuracy ?? 0}%`}                                              sub="this week" positive={(week?.avgAccuracy ?? 0) >= 75} />
          <StatCard label="Streak"       value={String(stats?.streakCurrent ?? 0)}                                         sub="days" positive={(stats?.streakCurrent ?? 0) > 0} />
        </div>
      )}

      {/* AI Insight card */}
      <div className="p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl mb-6">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 rounded-lg bg-[#e8400c]/10 flex items-center justify-center">
            <BrainCircuit size={13} strokeWidth={1.75} className="text-[#e8400c]" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Coach's Take</span>
          {insightLoading && <Loader2 size={11} className="text-zinc-600 animate-spin ml-1" />}
        </div>
        {insightLoading ? (
          <div className="flex flex-col gap-2">
            <Sk className="h-3 w-full" />
            <Sk className="h-3 w-4/5" />
            <Sk className="h-3 w-3/5" />
          </div>
        ) : insight ? (
          <p className="text-sm text-zinc-300 leading-relaxed">{insight}</p>
        ) : (
          <div className="flex items-center gap-2">
            <Zap size={11} strokeWidth={2} className="text-[#e8400c] shrink-0" />
            <p className="text-[11px] text-zinc-600 italic">Play some games to get your personalized coaching insight.</p>
          </div>
        )}
      </div>

      {/* Streak + Puzzle row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div className="p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl">
          <p className="text-xs font-bold text-zinc-400 mb-3 uppercase tracking-widest">Weekly Streak</p>
          <div className="flex items-center justify-between">
            {['M','T','W','T','F','S','S'].map((d, i) => (
              <div key={i} className={`w-7 h-7 rounded-lg flex items-center justify-center text-[9px] font-bold ${
                stats?.streakDays?.[i] ? 'bg-[#e8400c] text-white shadow-sm shadow-[#e8400c33]' : 'bg-[#1a1a1a] text-zinc-700'
              }`}>{d}</div>
            ))}
          </div>
        </div>

        <div className="p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl">
          <p className="text-xs font-bold text-zinc-400 mb-3 uppercase tracking-widest">Puzzle Performance</p>
          {loading ? <Sk className="h-8 w-32" /> : (
            <div className="flex items-end gap-3">
              <span className="text-3xl font-bold text-zinc-100 font-mono">{Math.round(stats?.puzzleAccuracy ?? 0)}%</span>
              <span className="text-sm text-zinc-600 mb-1">{stats?.puzzlesSolved ?? 0} solved</span>
            </div>
          )}
          <div className="mt-3 h-1.5 bg-[#1a1a1a] rounded-full overflow-hidden">
            <div className="h-full bg-[#e8400c] rounded-full transition-all" style={{ width: `${stats?.puzzleAccuracy ?? 0}%` }} />
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        <Link href="/supercoach/report" className="h-10 px-6 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center gap-2 rounded-lg transition-colors">
          Full Report →
        </Link>
        <Link href="/supercoach/chat" className="h-10 px-6 border border-[#2a2a2a] hover:border-zinc-600 text-zinc-400 hover:text-zinc-100 text-xs font-medium flex items-center gap-2 rounded-lg transition-colors">
          Ask Coach
        </Link>
      </div>
    </div>
  );
}
