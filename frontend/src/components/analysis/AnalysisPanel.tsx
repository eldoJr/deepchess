'use client';

import { Cpu, Play, Square, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { EngineResult, TopLine } from '@/hooks/useStockfish';

interface AnalysisPanelProps {
  result: EngineResult | null;
  lines: TopLine[];
  analyzing: boolean;
  depth: number;
  onDepthChange: (d: number) => void;
  onToggle: () => void;
}

const DEPTHS = [10, 15, 18, 20, 25];

function formatEval(cp: number, mate: number | null): string {
  if (mate !== null) return `M${Math.abs(mate)}`;
  const v = cp / 100;
  return (v >= 0 ? '+' : '') + v.toFixed(2);
}

function formatPv(pv: string): string {
  // Show first 5 UCI tokens as-is (SAN conversion would need chess.js here)
  return pv.split(' ').slice(0, 5).join(' ');
}

export function AnalysisPanel({
  result, lines, analyzing, depth, onDepthChange, onToggle,
}: AnalysisPanelProps) {
  const evalStr = result ? formatEval(result.eval, result.mate) : '0.00';
  const evalPositive = result ? (result.mate !== null ? result.mate > 0 : result.eval > 0) : true;

  return (
    <div className="flex flex-col border-b border-[#1f1f1f] shrink-0">
      {/* Header */}
      <div className="px-4 h-10 flex items-center justify-between border-b border-[#1f1f1f]">
        <div className="flex items-center gap-2">
          <Cpu size={12} strokeWidth={1.75} className="text-zinc-500" />
          <span className="text-[10px] font-semibold tracking-widest uppercase text-zinc-500">Stockfish 16</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-zinc-600">Depth</span>
          <select
            value={depth}
            onChange={(e) => onDepthChange(Number(e.target.value))}
            className="bg-transparent text-[10px] font-mono text-zinc-400 outline-none cursor-pointer"
          >
            {DEPTHS.map((d) => <option key={d} value={d} className="bg-[#111]">{d}</option>)}
          </select>
        </div>
      </div>

      {/* Eval + toggle */}
      <div className="px-4 py-3 flex items-center justify-between border-b border-[#1f1f1f]">
        <div className="flex flex-col gap-0.5">
          <span className={`font-mono text-2xl font-bold leading-none ${
            evalPositive ? 'text-zinc-100' : 'text-zinc-400'
          }`}>
            {evalStr}
          </span>
          <span className="text-[10px] text-zinc-600 uppercase tracking-wider">
            {result ? `depth ${result.depth}` : 'not analyzing'}
          </span>
        </div>
        <button
          onClick={onToggle}
          className={`h-7 px-3 text-[10px] font-semibold tracking-wider uppercase flex items-center gap-1.5 transition-colors rounded ${
            analyzing
              ? 'bg-[#1f1f1f] text-zinc-400 hover:bg-[#2a2a2a]'
              : 'bg-[#e8400c] hover:bg-[#ff4d1a] text-white'
          }`}
        >
          {analyzing
            ? <><Square size={9} strokeWidth={2} className="fill-current" /> Stop</>
            : <><Play size={9} strokeWidth={2} className="fill-current" /> Analyze</>
          }
        </button>
      </div>

      {/* Top lines */}
      <div className="flex flex-col divide-y divide-[#1a1a1a]">
        {lines.length === 0 && !analyzing && (
          <p className="px-4 py-3 text-[11px] text-zinc-700">Press Analyze to start engine.</p>
        )}
        {analyzing && lines.length === 0 && (
          <div className="px-4 py-3 flex items-center gap-2 text-zinc-600">
            <span className="w-1.5 h-1.5 rounded-full bg-[#e8400c] animate-pulse" />
            <span className="text-[11px]">Calculating…</span>
          </div>
        )}
        {lines.map((line, i) => {
          const positive = line.mate !== null ? line.mate > 0 : line.eval > 0;
          const neutral  = line.mate === null && Math.abs(line.eval) < 20;
          const Icon = neutral ? Minus : positive ? TrendingUp : TrendingDown;
          return (
            <div key={i} className="px-4 py-2.5 flex items-start gap-3 hover:bg-[#111] transition-colors cursor-default">
              <div className="flex items-center gap-1 shrink-0 w-14">
                <Icon size={10} strokeWidth={1.5} className={positive ? 'text-[#e8400c]' : 'text-zinc-600'} />
                <span className={`font-mono text-xs font-bold ${
                  positive ? 'text-zinc-100' : neutral ? 'text-zinc-400' : 'text-zinc-500'
                }`}>
                  {formatEval(line.eval, line.mate)}
                </span>
              </div>
              <span className="font-mono text-[10px] text-zinc-600 leading-relaxed break-all">
                {formatPv(line.pv)}
              </span>
            </div>
          );
        })}
      </div>

      {/* Best move */}
      {result?.bestMove && (
        <div className="px-4 py-2 border-t border-[#1f1f1f] flex items-center justify-between">
          <span className="text-[10px] text-zinc-600 uppercase tracking-wider">Best move</span>
          <span className="font-mono text-sm font-bold text-[#e8400c]">{result.bestMove}</span>
        </div>
      )}
    </div>
  );
}
