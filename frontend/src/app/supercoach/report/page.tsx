'use client';

import { useEffect, useState } from 'react';
import { useDashboard } from '@/hooks/useDashboard';
import { apiClient } from '@/lib/api/client';
import { FileBarChart2, Loader2, RefreshCw } from 'lucide-react';
import Link from 'next/link';

interface Report {
  blunders: string;
  discipline: string;
  tactics: string;
  conversion: string;
  preparation: string;
  priority: string;
}

function Sk({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-[#1a1a1a] rounded-lg ${className}`} />;
}

function Section({ title, score, text, loading }: { title: string; score: number; text: string; loading: boolean }) {
  const color = score >= 70 ? '#10b981' : score >= 45 ? '#e8400c' : '#ef4444';
  return (
    <div className="p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-zinc-300 uppercase tracking-widest">{title}</p>
        <span className="font-mono text-sm font-bold" style={{ color }}>{score}/100</span>
      </div>
      <div className="h-1 bg-[#1a1a1a] rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${score}%`, background: color }} />
      </div>
      {loading ? (
        <div className="flex flex-col gap-1.5">
          <Sk className="h-2.5 w-full" />
          <Sk className="h-2.5 w-4/5" />
        </div>
      ) : (
        <p className="text-[11px] text-zinc-500 leading-relaxed">{text}</p>
      )}
    </div>
  );
}

export default function SupercoachReportPage() {
  const { data, loading: dashLoading } = useDashboard();
  const week = data?.weekPerformance;
  const stats = data?.stats;

  const [report, setReport] = useState<Report | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  const fetchReport = () => {
    if (!data) return;
    setReportLoading(true);
    apiClient.post<Report>('/chat/supercoach/report', {})
      .then(setReport)
      .catch(() => setReport(null))
      .finally(() => setReportLoading(false));
  };

  useEffect(() => { fetchReport(); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Compute numeric scores from real data for the bar
  const blunderScore  = week ? Math.max(0, Math.round(100 - (week.losses / Math.max(week.total, 1)) * 100)) : 50;
  const disciplineScore = Math.round(stats?.puzzleAccuracy ?? 50);
  const tacticsScore    = Math.round(stats?.puzzleAccuracy ?? 50);
  const conversionScore = week ? Math.round((week.wins / Math.max(week.total, 1)) * 100) : 50;
  const prepScore       = 60;

  const sections = [
    { key: 'blunders',    title: 'Blunders',    score: blunderScore,    text: report?.blunders    ?? '' },
    { key: 'discipline',  title: 'Discipline',  score: disciplineScore, text: report?.discipline  ?? '' },
    { key: 'tactics',     title: 'Tactics',     score: tacticsScore,    text: report?.tactics     ?? '' },
    { key: 'conversion',  title: 'Conversion',  score: conversionScore, text: report?.conversion  ?? '' },
    { key: 'preparation', title: 'Preparation', score: prepScore,       text: report?.preparation ?? '' },
  ];

  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[1000px] mx-auto">
      <div className="mb-8 flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="w-0.5 h-4 bg-[#e8400c]" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Supercoach</span>
          </div>
          <div className="flex items-center gap-3">
            <FileBarChart2 size={20} strokeWidth={1.5} className="text-[#e8400c]" />
            <h1 className="text-2xl font-bold text-zinc-100">Report</h1>
            {reportLoading && <Loader2 size={14} className="text-zinc-600 animate-spin" />}
          </div>
          <p className="text-sm text-zinc-600 mt-1">Five-section AI deep dive into your game.</p>
        </div>
        <button
          onClick={fetchReport}
          disabled={reportLoading || dashLoading}
          className="h-9 px-4 border border-[#2a2a2a] hover:border-zinc-600 text-zinc-500 hover:text-zinc-200 text-xs font-medium flex items-center gap-2 rounded-lg transition-all disabled:opacity-40"
        >
          <RefreshCw size={12} strokeWidth={2} className={reportLoading ? 'animate-spin' : ''} />
          Regenerate
        </button>
      </div>

      {/* 5 sections */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        {sections.map((s) => (
          <Section key={s.key} title={s.title} score={s.score} text={s.text} loading={reportLoading || dashLoading} />
        ))}
      </div>

      {/* Priority callout */}
      <div className="p-5 bg-[#111] border border-[#1f1f1f] rounded-2xl mb-6 flex items-start gap-3">
        <div className="w-8 h-8 rounded-xl bg-[#e8400c]/10 border border-[#e8400c]/20 flex items-center justify-center shrink-0 mt-0.5">
          <FileBarChart2 size={14} strokeWidth={1.75} className="text-[#e8400c]" />
        </div>
        <div className="flex-1">
          <p className="text-xs font-bold text-zinc-300 mb-1">Coach's Priority This Week</p>
          {reportLoading || dashLoading ? (
            <div className="flex flex-col gap-1.5">
              <Sk className="h-2.5 w-full" />
              <Sk className="h-2.5 w-3/5" />
            </div>
          ) : (
            <p className="text-sm text-zinc-400 leading-relaxed">
              {report?.priority ?? 'Play some games to generate your personalized coaching report.'}
            </p>
          )}
        </div>
      </div>

      <div className="flex gap-3">
        <Link href="/supercoach/chat" className="h-10 px-6 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center gap-2 rounded-lg transition-colors">
          Discuss with Coach →
        </Link>
        <Link href="/train/conversion" className="h-10 px-6 border border-[#2a2a2a] hover:border-zinc-600 text-zinc-400 hover:text-zinc-100 text-xs font-medium flex items-center gap-2 rounded-lg transition-colors">
          Conversion Trainer
        </Link>
      </div>
    </div>
  );
}
