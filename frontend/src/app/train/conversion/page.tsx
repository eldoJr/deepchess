import Link from 'next/link';
import { TrendingUp } from 'lucide-react';

export default function ConversionPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[900px] mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Train · Conversion</span>
        </div>
        <h1 className="text-2xl font-bold text-zinc-100">Conversion Trainer</h1>
        <p className="text-sm text-zinc-600 mt-1">Won the position, lost the game? Drill the moments you let it slip.</p>
      </div>
      <div className="p-8 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl flex flex-col items-center gap-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#e8400c]/10 border border-[#e8400c]/20 flex items-center justify-center">
          <TrendingUp size={24} strokeWidth={1.5} className="text-[#e8400c]" />
        </div>
        <p className="text-zinc-400 text-sm max-w-sm">Conversion training identifies positions where you had a winning advantage and failed to convert. Coming soon.</p>
        <Link href="/play" className="h-9 px-6 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center rounded-lg transition-colors">Play to Generate Data</Link>
      </div>
    </div>
  );
}
