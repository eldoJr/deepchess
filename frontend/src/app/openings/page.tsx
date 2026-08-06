import Link from 'next/link';

const OPENINGS = [
  { eco: 'B90', name: 'Sicilian Defense', variation: 'Najdorf Variation', moves: '1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6', popularity: 94, winRate: 52 },
  { eco: 'C65', name: 'Ruy Lopez', variation: 'Berlin Defense', moves: '1.e4 e5 2.Nf3 Nc6 3.Bb5 Nf6', popularity: 88, winRate: 54 },
  { eco: 'D37', name: "Queen's Gambit Declined", variation: 'Classical Variation', moves: '1.d4 d5 2.c4 e6 3.Nc3 Nf6 4.Nf3 Be7', popularity: 82, winRate: 51 },
  { eco: 'E60', name: "King's Indian Defense", variation: 'Main Line', moves: '1.d4 Nf6 2.c4 g6 3.Nc3 Bg7 4.e4 d6', popularity: 79, winRate: 49 },
  { eco: 'A45', name: "Queen's Pawn Game", variation: "Trompowsky Attack", moves: '1.d4 Nf6 2.Bg5', popularity: 71, winRate: 53 },
  { eco: 'C00', name: 'French Defense', variation: 'Advance Variation', moves: '1.e4 e6 2.d4 d5 3.e5', popularity: 68, winRate: 50 },
  { eco: 'A00', name: "King's Fianchetto", variation: "Benko Opening", moves: '1.g3', popularity: 45, winRate: 48 },
  { eco: 'B01', name: 'Scandinavian Defense', variation: 'Main Line', moves: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5', popularity: 62, winRate: 47 },
];

const CATEGORIES = ['All', 'e4 Openings', 'd4 Openings', 'Flank Openings'];

export default function OpeningsPage() {
  return (
    <div className="flex-1 flex flex-col">
      {/* Header */}
      <div className="border-b border-surface-border">
        <div className="max-w-screen-xl mx-auto px-6 py-8">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-1 h-3 bg-primary" />
            <span className="text-[10px] font-medium tracking-widest uppercase text-zinc-500">Theory</span>
          </div>
          <h1 className="text-2xl font-bold text-zinc-100 tracking-tight">Opening Explorer</h1>
        </div>
      </div>

      <div className="max-w-screen-xl mx-auto px-6 py-8 w-full flex flex-col gap-6">
        {/* Filters */}
        <div className="flex items-center gap-3">
          <div className="flex border border-surface-border">
            {CATEGORIES.map((cat, i) => (
              <button
                key={cat}
                className={`px-4 h-8 text-xs font-medium transition-colors ${
                  i === 0 ? 'bg-primary text-white' : 'text-zinc-500 hover:text-zinc-200 hover:bg-surface-hover'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <input
            placeholder="Search openings…"
            className="h-8 px-3 bg-surface border border-surface-border text-xs text-zinc-300 placeholder-zinc-600 outline-none focus:border-zinc-600 w-52 transition-colors"
          />
        </div>

        {/* Table */}
        <div className="border border-surface-border overflow-hidden">
          <div className="grid grid-cols-[1fr_3fr_2fr_1fr_1fr_auto] bg-surface-raised border-b border-surface-border">
            {['ECO', 'Opening', 'Moves', 'Popularity', 'Win Rate', ''].map((h) => (
              <div key={h} className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-600">{h}</div>
            ))}
          </div>

          {OPENINGS.map((op, i) => (
            <div
              key={op.eco}
              className={`grid grid-cols-[1fr_3fr_2fr_1fr_1fr_auto] hover:bg-surface-hover transition-colors group ${
                i !== OPENINGS.length - 1 ? 'border-b border-surface-border' : ''
              }`}
            >
              <div className="px-4 py-3 font-mono text-xs text-primary font-bold">{op.eco}</div>
              <div className="px-4 py-3 flex flex-col gap-0.5">
                <span className="text-xs font-medium text-zinc-200">{op.name}</span>
                <span className="text-[10px] text-zinc-600">{op.variation}</span>
              </div>
              <div className="px-4 py-3 font-mono text-[10px] text-zinc-500 truncate self-center">{op.moves}</div>
              <div className="px-4 py-3 self-center">
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1 bg-surface-border overflow-hidden w-16">
                    <div className="h-full bg-primary" style={{ width: `${op.popularity}%` }} />
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500">{op.popularity}%</span>
                </div>
              </div>
              <div className={`px-4 py-3 text-xs font-mono font-bold self-center ${
                op.winRate > 52 ? 'text-emerald-400' : op.winRate < 49 ? 'text-red-400' : 'text-zinc-400'
              }`}>
                {op.winRate}%
              </div>
              <div className="px-4 py-3 self-center">
                <Link
                  href={`/analysis?opening=${op.eco}`}
                  className="text-[10px] text-zinc-600 hover:text-primary transition-colors font-medium"
                >
                  Study →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
