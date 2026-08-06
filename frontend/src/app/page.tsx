import Link from 'next/link';
import { Cpu, MessageSquare, AlertTriangle, BookOpen, Zap, FileText, ArrowRight } from 'lucide-react';

const features = [
  { icon: Cpu,            title: 'Stockfish Engine',   desc: 'Depth-configurable analysis up to depth 30. See centipawn evaluations and best lines for every position.' },
  { icon: MessageSquare,  title: 'LLM Coaching',       desc: 'GPT-4 explains every move in plain language. Understand the why behind each decision, not just the what.' },
  { icon: AlertTriangle,  title: 'Blunder Detection',  desc: 'Automatic classification of brilliant moves, inaccuracies, mistakes, and blunders across your full game.' },
  { icon: BookOpen,       title: 'Opening Library',    desc: 'Identify openings and variations instantly. Study theory directly from any position on the board.' },
  { icon: Zap,            title: 'Real-time Analysis', desc: 'Socket-powered live evaluation bar updates as you play through moves. No page reloads.' },
  { icon: FileText,       title: 'PGN Import',         desc: 'Paste any PGN and get a full annotated game report with move-by-move AI commentary.' },
];

const stats = [
  { value: '30+',    label: 'Analysis Depth' },
  { value: 'GPT-4o', label: 'AI Model'       },
  { value: '<200ms', label: 'Eval Latency'   },
  { value: '∞',      label: 'Games Stored'   },
];

export default function HomePage() {
  return (
    <main className="flex-1">
      {/* Hero */}
      <section className="border-b border-surface-border">
        <div className="max-w-screen-2xl mx-auto px-6 py-24 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div className="flex flex-col gap-6">
            <Link href="/" className="flex items-center gap-3 mb-2 w-fit">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="DeepChess" width={44} height={44} style={{ display: 'block', background: '#0a0a0a' }} />
              <span className="text-2xl font-bold tracking-widest uppercase text-zinc-100">
                Deep<span className="text-[#e8400c]">Chess</span>
              </span>
            </Link>

            <div className="flex items-center gap-2">
              <span className="w-1 h-4 bg-[#e8400c]" />
              <span className="text-xs font-medium tracking-widest uppercase text-[#e8400c]">
                AI-Powered Chess Analysis
              </span>
            </div>

            <h1 className="text-6xl font-bold leading-[1.05] tracking-tight text-zinc-100">
              Analyze.<br />
              Understand.<br />
              <span className="text-[#e8400c]">Improve.</span>
            </h1>

            <p className="text-zinc-400 text-lg leading-relaxed max-w-md">
              DeepChess combines Stockfish engine precision with GPT-4 natural language coaching.
              Every move explained. Every mistake understood.
            </p>

            <div className="flex items-center gap-3 pt-2">
              <Link href="/analysis" className="px-6 h-11 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-sm font-semibold tracking-wide flex items-center gap-2 transition-colors">
                Start Analyzing <ArrowRight size={14} strokeWidth={2} />
              </Link>
              <Link href="/import" className="px-6 h-11 border border-[#222] hover:border-zinc-600 text-zinc-300 text-sm font-medium flex items-center transition-colors">
                Import a Game
              </Link>
            </div>
          </div>

          {/* Board preview */}
          <div className="relative">
            <div className="aspect-square w-full max-w-[480px] mx-auto border border-[#222] overflow-hidden">
              <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
                {Array.from({ length: 64 }).map((_, i) => {
                  const row = Math.floor(i / 8);
                  const col = i % 8;
                  const light = (row + col) % 2 === 0;
                  return <div key={i} className="w-full h-full" style={{ background: light ? '#f0d9b5' : '#b58863' }} />;
                })}
              </div>
            </div>
            <div className="absolute -right-4 top-0 h-full w-2 bg-[#222] flex flex-col">
              <div className="w-full bg-zinc-100" style={{ height: '45%' }} />
              <div className="w-full bg-[#1a1a1a] flex-1" />
            </div>
            <div className="absolute -bottom-4 left-0 bg-[#111] border border-[#222] px-4 py-2 flex items-center gap-3">
              <span className="text-xs text-zinc-500 uppercase tracking-wider">Evaluation</span>
              <span className="font-mono text-sm font-bold text-[#e8400c]">+0.3</span>
              <span className="text-xs text-zinc-700">|</span>
              <span className="text-xs text-zinc-500">Best: <span className="font-mono text-zinc-300">e4</span></span>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-b border-[#1f1f1f]">
        <div className="max-w-screen-2xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-[#1f1f1f]">
            {stats.map(({ value, label }) => (
              <div key={label} className="px-8 py-8 flex flex-col gap-1">
                <span className="text-3xl font-bold text-[#e8400c] font-mono">{value}</span>
                <span className="text-xs text-zinc-500 uppercase tracking-wider">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-b border-[#1f1f1f]">
        <div className="max-w-screen-2xl mx-auto px-6 py-20">
          <div className="flex items-center gap-2 mb-12">
            <span className="w-1 h-4 bg-[#e8400c]" />
            <span className="text-xs font-medium tracking-widest uppercase text-zinc-500">Platform Features</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-[#1f1f1f]">
            {features.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="bg-[#0a0a0a] p-8 flex flex-col gap-4 hover:bg-[#111] transition-colors group">
                <Icon size={20} strokeWidth={1.5} className="text-[#e8400c]" />
                <h3 className="text-sm font-semibold text-zinc-100 tracking-wide">{title}</h3>
                <p className="text-sm text-zinc-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section>
        <div className="max-w-screen-2xl mx-auto px-6 py-20 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="flex flex-col gap-2">
            <h2 className="text-3xl font-bold text-zinc-100">Ready to improve your game?</h2>
            <p className="text-zinc-500 text-sm">No account required to start analyzing.</p>
          </div>
          <Link href="/analysis" className="px-8 h-12 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-sm font-semibold tracking-wide flex items-center gap-2 transition-colors whitespace-nowrap">
            Open Analysis Board <ArrowRight size={14} strokeWidth={2} />
          </Link>
        </div>
      </section>
    </main>
  );
}
