import Link from 'next/link';
import { GraduationCap, BrainCircuit, Zap, MessageSquare } from 'lucide-react';

const FEATURES = [
  { icon: BrainCircuit, title: 'Move-by-move coaching',   desc: 'After every move, the AI explains what happened and what to consider next.' },
  { icon: Zap,          title: 'Real-time blunder alerts', desc: 'Get warned before you commit a losing move — not after.' },
  { icon: MessageSquare,title: 'Ask mid-game',             desc: 'Pause and ask the coach anything about the current position.' },
];

export default function PlayCoachPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[900px] mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Play</span>
          <span className="text-[9px] font-bold uppercase tracking-widest text-[#e8400c] bg-[#e8400c]/10 px-2 py-0.5 rounded-full ml-1">NEW</span>
        </div>
        <div className="flex items-center gap-3 mb-2">
          <GraduationCap size={22} strokeWidth={1.5} className="text-[#e8400c]" />
          <h1 className="text-2xl font-bold text-zinc-100">Play vs Coach</h1>
        </div>
        <p className="text-sm text-zinc-600 max-w-lg">
          Play a real game against an AI opponent while your personal coach watches every move and guides you in real time.
        </p>
      </div>

      {/* Feature cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
        {FEATURES.map(({ icon: Icon, title, desc }) => (
          <div key={title} className="p-4 bg-[#0f0f0f] border border-[#1f1f1f] rounded-xl flex flex-col gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#e8400c]/10 flex items-center justify-center">
              <Icon size={14} strokeWidth={1.75} className="text-[#e8400c]" />
            </div>
            <div>
              <p className="text-xs font-bold text-zinc-200">{title}</p>
              <p className="text-[10px] text-zinc-600 mt-1 leading-relaxed">{desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="p-6 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl flex flex-col items-center gap-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#e8400c]/10 border border-[#e8400c]/20 flex items-center justify-center">
          <GraduationCap size={24} strokeWidth={1.5} className="text-[#e8400c]" />
        </div>
        <div>
          <p className="text-sm font-bold text-zinc-100">Coming very soon</p>
          <p className="text-[11px] text-zinc-600 mt-1 max-w-sm">
            Coach mode is in development. In the meantime, play a regular game and review it with Supercoach afterwards.
          </p>
        </div>
        <div className="flex gap-3">
          <Link href="/play" className="h-9 px-6 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center rounded-lg transition-colors">
            Play vs Bot
          </Link>
          <Link href="/supercoach/chat" className="h-9 px-5 border border-[#2a2a2a] hover:border-zinc-600 text-zinc-400 hover:text-zinc-100 text-xs font-medium flex items-center rounded-lg transition-colors">
            Open Coach Chat
          </Link>
        </div>
      </div>
    </div>
  );
}
