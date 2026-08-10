import Link from 'next/link';
import { RotateCcw } from 'lucide-react';

export default function BlunderTrainingPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[900px] mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Train · Blunders</span>
        </div>
        <h1 className="text-2xl font-bold text-zinc-100">Blunder Training</h1>
        <p className="text-sm text-zinc-600 mt-1">Replay every mistake with the coach in your ear.</p>
      </div>
      <div className="p-8 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl flex flex-col items-center gap-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#e8400c]/10 border border-[#e8400c]/20 flex items-center justify-center">
          <RotateCcw size={24} strokeWidth={1.5} className="text-[#e8400c]" />
        </div>
        <p className="text-zinc-400 text-sm max-w-sm">Import or play games to populate your blunder queue, then replay each mistake with AI coaching.</p>
        <div className="flex gap-2">
          <Link href="/train/blunder-shield" className="h-9 px-5 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center rounded-lg transition-colors">Blunder Shield</Link>
          <Link href="/import" className="h-9 px-5 border border-[#2a2a2a] hover:border-zinc-600 text-zinc-400 hover:text-zinc-100 text-xs font-medium flex items-center rounded-lg transition-colors">Import Game</Link>
        </div>
      </div>
    </div>
  );
}
