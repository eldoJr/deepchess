'use client';

import { useDashboard } from '@/hooks/useDashboard';
import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';

function Sk({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-[#1a1a1a] rounded-lg ${className}`} />;
}

export default function BlunderShieldPage() {
  const { data, loading } = useDashboard();

  const losses = (data?.lastGames ?? []).filter((g) => {
    const won = (g.status === 'checkmate' && g.playerColor === 'white') || (g.status === 'resigned' && g.playerColor === 'black');
    return !won && g.status !== 'active' && g.status !== 'draw';
  });

  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[900px] mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Train · Blunders</span>
        </div>
        <h1 className="text-2xl font-bold text-zinc-100">Blunder Shield</h1>
        <p className="text-sm text-zinc-600 mt-1">Spot the blunder before it costs you. Trained on your losses.</p>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">{Array.from({ length: 3 }).map((_, i) => <Sk key={i} className="h-16 w-full" />)}</div>
      ) : losses.length === 0 ? (
        <div className="p-8 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl flex flex-col items-center gap-4 text-center">
          <ShieldAlert size={32} strokeWidth={1.5} className="text-amber-500" />
          <p className="text-zinc-400 text-sm">No losses to drill yet. Play some games first.</p>
          <Link href="/play" className="h-9 px-6 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center rounded-lg transition-colors">Play Now</Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {losses.map((g) => (
            <div key={g.id} className="flex items-center justify-between p-4 bg-[#0f0f0f] border border-[#1f1f1f] rounded-xl hover:border-amber-500/20 transition-all">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0">
                  <ShieldAlert size={14} strokeWidth={1.75} className="text-amber-500" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-zinc-200 capitalize">vs {g.botId}</p>
                  <p className="text-[10px] text-zinc-600">{g.opening} · {g.movesCount} moves</p>
                </div>
              </div>
              <Link href={`/analysis?game=${g.id}`} className="h-8 px-4 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-400 text-[10px] font-semibold flex items-center rounded-lg transition-all">
                Drill →
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
