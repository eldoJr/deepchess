import Link from 'next/link';
import { LayoutPanelLeft, FileCog, PenSquare, Cpu, Calculator } from 'lucide-react';

const TOOLS = [
  { href: '/analysis',        icon: LayoutPanelLeft, label: 'Analysis Board',  desc: 'Free analysis board with engine evaluation.' },
  { href: '/import',          icon: FileCog,         label: 'Game Review',     desc: 'Import a game and walk it move by move with the engine.' },
  { href: '/tools/editor',    icon: PenSquare,       label: 'Board Editor',    desc: 'Drag-and-drop position editor. Export FEN/PGN.' },
  { href: '/tools/next-move', icon: Cpu,             label: 'Next Move',       desc: 'Engine-best continuation from any FEN.' },
  { href: '/tools/elo',       icon: Calculator,      label: 'Elo Calculator',  desc: 'Estimate rating change from any result.' },
];

export default function ToolsPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[900px] mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Tools</span>
        </div>
        <h1 className="text-2xl font-bold text-zinc-100">Tools</h1>
        <p className="text-sm text-zinc-600 mt-1">Standalone utilities for analysis and preparation.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {TOOLS.map(({ href, icon: Icon, label, desc }) => (
          <Link key={href} href={href} className="group flex flex-col gap-4 p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl hover:border-[#e8400c]/30 hover:bg-[#111] transition-all">
            <div className="w-9 h-9 rounded-xl bg-[#1a1a1a] group-hover:bg-[#e8400c]/10 flex items-center justify-center transition-colors">
              <Icon size={16} strokeWidth={1.75} className="text-[#e8400c]" />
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
