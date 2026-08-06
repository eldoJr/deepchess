'use client';

import { useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { Cpu, Play, Square, TrendingUp } from 'lucide-react';

const DEPTHS = [10, 15, 20, 25, 30];

const MOCK_LINES = [
  { eval: '+0.3', moves: 'e4 e5 Nf3 Nc6 Bb5' },
  { eval: '+0.1', moves: 'd4 d5 c4 e6 Nc3'   },
  { eval: '0.0',  moves: 'Nf3 Nf6 g3 g6 Bg2' },
];

export function AnalysisPanel() {
  const { analysis } = useGameStore();
  const [depth, setDepth] = useState(20);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const evalDisplay = analysis
    ? analysis.evaluation > 0
      ? `+${(analysis.evaluation / 100).toFixed(2)}`
      : (analysis.evaluation / 100).toFixed(2)
    : '0.00';

  return (
    <div className="flex flex-col border-b border-surface-border shrink-0">
      {/* Header */}
      <div className="px-4 h-10 flex items-center justify-between border-b border-surface-border">
        <div className="flex items-center gap-2">
          <Cpu size={12} strokeWidth={1.75} className="text-zinc-500" />
          <span className="text-[10px] font-semibold tracking-widest uppercase text-zinc-500">Engine</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-zinc-600">Depth</span>
          <select
            value={depth}
            onChange={(e) => setDepth(Number(e.target.value))}
            className="bg-transparent text-[10px] font-mono text-zinc-400 outline-none cursor-pointer"
          >
            {DEPTHS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      </div>

      {/* Eval display */}
      <div className="px-4 py-3 flex items-center justify-between border-b border-surface-border">
        <div className="flex flex-col gap-0.5">
          <span className="font-mono text-2xl font-bold text-[#e8400c]">{evalDisplay}</span>
          <span className="text-[10px] text-zinc-600 uppercase tracking-wider">Centipawn eval</span>
        </div>
        <button
          onClick={() => setIsAnalyzing(!isAnalyzing)}
          className={`h-7 px-3 text-[10px] font-semibold tracking-wider uppercase flex items-center gap-1.5 transition-colors ${
            isAnalyzing
              ? 'bg-[#1f1f1f] text-zinc-400 hover:bg-zinc-700'
              : 'bg-[#e8400c] hover:bg-[#ff4d1a] text-white'
          }`}
        >
          {isAnalyzing
            ? <><Square size={10} strokeWidth={2} /> Stop</>
            : <><Play size={10} strokeWidth={2} fill="currentColor" /> Analyze</>
          }
        </button>
      </div>

      {/* Top lines */}
      <div className="flex flex-col divide-y divide-surface-border">
        {MOCK_LINES.map((line, i) => (
          <div key={i} className="px-4 py-2.5 flex items-start gap-3 hover:bg-surface-hover transition-colors cursor-pointer group">
            <div className="flex items-center gap-1 shrink-0 w-12">
              <TrendingUp size={10} strokeWidth={1.5} className={parseFloat(line.eval) > 0 ? 'text-[#e8400c]' : 'text-zinc-600'} />
              <span className={`font-mono text-xs font-bold ${
                parseFloat(line.eval) > 0.5 ? 'text-[#e8400c]' :
                parseFloat(line.eval) < -0.5 ? 'text-zinc-500' : 'text-zinc-300'
              }`}>
                {line.eval}
              </span>
            </div>
            <span className="font-mono text-[11px] text-zinc-500 leading-relaxed group-hover:text-zinc-400 transition-colors">
              {line.moves}
            </span>
          </div>
        ))}
      </div>

      {analysis?.bestMove && (
        <div className="px-4 py-2 border-t border-surface-border flex items-center justify-between">
          <span className="text-[10px] text-zinc-600 uppercase tracking-wider">Best Move</span>
          <span className="font-mono text-sm font-bold text-zinc-100">{analysis.bestMove}</span>
        </div>
      )}
    </div>
  );
}
