import Link from 'next/link';
import { CalendarDays, FileBarChart2, MessageSquare } from 'lucide-react';

const ITEMS = [
  { href: '/supercoach/today',  icon: CalendarDays,  label: 'Today',  desc: "Yesterday's games scored against your 30-day baseline." },
  { href: '/supercoach/report', icon: FileBarChart2, label: 'Report', desc: 'Five-section deep dive. Blunders, discipline, tactics, conversion, preparation.' },
  { href: '/supercoach/chat',   icon: MessageSquare, label: 'Chat',   desc: 'Metrics coach over your data. Ask anything.', tag: 'BETA' },
];

export default function SupercoachPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[900px] mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">AI Coaching</span>
        </div>
        <h1 className="text-2xl font-bold text-zinc-100">Supercoach</h1>
        <p className="text-sm text-zinc-600 mt-1">Your personal AI coach, powered by your data.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {ITEMS.map(({ href, icon: Icon, label, desc, tag }) => (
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
