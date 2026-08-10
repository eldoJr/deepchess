'use client';

import { useDashboard } from '@/hooks/useDashboard';
import { FileBarChart2, CheckCircle2, XCircle, Minus } from 'lucide-react';
import Link from 'next/link';

function Sk({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-[#1a1a1a] rounded-lg ${className}`} />;
}

function Section({ title, score, children }: { title: string; score: number; children: React.ReactNode }) {
  const color = score >= 70 ? '#10b981' : score >= 45 ? '#e8400c' : '#ef4444';
  return (
    <div className="p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-zinc-300 uppercase tracking-widest">{title}</p>
        <span className="font-mono text-sm font-bold" style={{ color }}>{score}/100</span>
      </div>
      <div className="h-1 bg-[#1a1a1a] rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${score}%`, background: color }} />
      </div>
      <p className="text-[11px] text-zinc-600 leading-relaxed">{children}</p>
    </div>
  );
}

export default function SupercoachReportPage() {
  const { data, loading } = useDashboard();
  const week = data?.weekPerformance;
  const stats = data?.stats;

  const blunderScore = week ? Math.max(0, 100 - (week.losses / Math.max(week.total, 1)) * 100) : 0;
  const disciplineScore = Math.round(stats?.puzzleAccuracy ?? 0);
  const tacticsScore = Math.round(stats?.puzzleAccuracy ?? 0);
  const conversionScore = week ? Math.round((week.wins / Math.max(week.total, 1)) * 100) : 0;
  const prepScore = 60;

  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[1000px] mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Supercoach</span>
        </div>
        <div className="flex items-center gap-3">
          <FileBarChart2 size={20} strokeWidth={1.5} className="text-[#e8400c]" />
          <h1 className="text-2xl font-bold text-zinc-100">Report</h1>
        </div>
        <p className="text-sm text-zinc-600 mt-1">Five-section deep dive into your game.</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {Array.from({ length: 5 }).map((_, i) => <Sk key={i} className="h-32" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            <Section title="Blunders" score={Math.round(blunderScore)}>
              {week?.losses === 0 ? 'No losses this week — clean record.' : `${week?.losses} loss${(week?.losses ?? 0) > 1 ? 'es' : ''} this week. Review them in Blunder Shield.`}
            </Section>
            <Section title="Discipline" score={disciplineScore}>
              {disciplineScore >= 70 ? 'Strong puzzle discipline. Keep the streak going.' : 'Puzzle accuracy below target. Aim for 75%+ daily.'}
            </Section>
            <Section title="Tactics" score={tacticsScore}>
              {tacticsScore >= 80 ? 'Excellent tactical vision this week.' : 'Tactics need work. Solve 10 puzzles daily to improve.'}
            </Section>
            <Section title="Conversion" score={conversionScore}>
              {conversionScore >= 60 ? 'Good conversion rate — you\'re closing out winning positions.' : 'Conversion is your biggest gap. Drill endgames and winning positions.'}
            </Section>
            <Section title="Preparation" score={prepScore}>
              Use the Opening Trainer to build a solid repertoire and reduce early-game surprises.
            </Section>
          </div>

          <div className="p-4 bg-[#111] border border-[#1f1f1f] rounded-xl flex items-start gap-3 mb-6">
            <div className="w-6 h-6 rounded-full bg-[#e8400c]/15 flex items-center justify-center shrink-0 mt-0.5">
              {conversionScore < 60 ? <XCircle size={13} className="text-[#e8400c]" /> : <CheckCircle2 size={13} className="text-emerald-400" />}
            </div>
            <div>
              <p className="text-xs font-semibold text-zinc-300 mb-0.5">Coach's Priority</p>
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                {conversionScore < 60
                  ? 'Focus on conversion this week. You\'re winning positions but not closing them out. Drill the Conversion Trainer daily.'
                  : 'You\'re performing well across the board. Keep the puzzle streak and focus on opening preparation.'}
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <Link href="/supercoach/chat" className="h-10 px-6 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center gap-2 rounded-lg transition-colors">
              Ask Coach <Minus size={12} />
            </Link>
            <Link href="/train/conversion" className="h-10 px-6 border border-[#2a2a2a] hover:border-zinc-600 text-zinc-400 hover:text-zinc-100 text-xs font-medium flex items-center gap-2 rounded-lg transition-colors">
              Conversion Trainer
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
