'use client';
import Link from 'next/link';
import { Target, RefreshCw, ShieldAlert, RotateCcw, TrendingUp, BookOpen } from 'lucide-react';

const MODULES = [
  { href: '/train/puzzles',          icon: Target,      label: 'Puzzles',            desc: 'Curated puzzles, unlimited. Elo-tracked. Global leaderboard.',                    tag: null },
  { href: '/train/woodpecker',       icon: RefreshCw,   label: 'Woodpecker',         desc: 'Spaced-repetition cycles. Retrain every miss.',                                   tag: null },
  { href: '/train/blunder-shield',   icon: ShieldAlert, label: 'Blunder Shield',     desc: 'Spot the blunder before it costs you. Trained on your losses.',                   tag: null },
  { href: '/train/blunder-training', icon: RotateCcw,   label: 'Blunder Training',   desc: 'Replay every mistake with the coach in your ear.',                                tag: null },
  { href: '/train/conversion',       icon: TrendingUp,  label: 'Conversion Trainer', desc: "Won the position, lost the game? Drill the moments you let it slip.",             tag: null },
  { href: '/train/openings',         icon: BookOpen,    label: 'Opening Trainer',    desc: '18 openings for both colours, drilled move by move with a coach on every line.', tag: 'New' },
];

export default function TrainPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[1200px] mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Training</span>
        </div>
        <h1 className="text-2xl font-bold text-zinc-100">Train</h1>
        <p className="text-sm text-zinc-600 mt-1">Pick a module and get to work.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {MODULES.map(({ href, icon: Icon, label, desc, tag }) => (
          <Link key={href} href={href} className="group flex flex-col gap-4 p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl hover:border-[#e8400c]/30 hover:bg-[#111] transition-all">
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-[#1a1a1a] group-hover:bg-[#e8400c]/10 flex items-center justify-center transition-colors">
                <Icon size={16} strokeWidth={1.75} className="text-[#e8400c]" />
              </div>
              {tag && <span className="text-[9px] font-bold uppercase tracking-widest text-[#e8400c] bg-[#e8400c]/10 px-2 py-1 rounded-full">{tag}</span>}
            </div>
            <div>
              <p className="text-sm font-bold text-zinc-100">{label}</p>
              <p className="text-[11px] text-zinc-600 mt-1 leading-relaxed">{desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
