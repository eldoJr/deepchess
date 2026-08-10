'use client';

import { useState } from 'react';
import { Calculator } from 'lucide-react';

function expected(ra: number, rb: number) {
  return 1 / (1 + Math.pow(10, (rb - ra) / 400));
}

function delta(ra: number, rb: number, score: number, k = 20) {
  return Math.round(k * (score - expected(ra, rb)));
}

export default function EloCalculatorPage() {
  const [myElo, setMyElo] = useState(1200);
  const [oppElo, setOppElo] = useState(1200);
  const [k, setK] = useState(20);

  const win  = delta(myElo, oppElo, 1, k);
  const draw = delta(myElo, oppElo, 0.5, k);
  const loss = delta(myElo, oppElo, 0, k);

  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[600px] mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Tools</span>
        </div>
        <div className="flex items-center gap-3">
          <Calculator size={18} strokeWidth={1.5} className="text-[#e8400c]" />
          <h1 className="text-2xl font-bold text-zinc-100">Elo Calculator</h1>
        </div>
        <p className="text-sm text-zinc-600 mt-1">Estimate rating change from any result.</p>
      </div>

      <div className="flex flex-col gap-4">
        {[
          { label: 'Your Elo', value: myElo, set: setMyElo },
          { label: 'Opponent Elo', value: oppElo, set: setOppElo },
          { label: `K-Factor: ${k}`, value: k, set: setK, min: 10, max: 40 },
        ].map(({ label, value, set, min = 400, max = 3200 }) => (
          <div key={label} className="flex flex-col gap-2">
            <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">{label}</label>
            <div className="flex items-center gap-3">
              <input type="range" min={min} max={max} value={value} onChange={(e) => set(Number(e.target.value))} className="flex-1 accent-[#e8400c]" />
              <input type="number" value={value} onChange={(e) => set(Number(e.target.value))}
                className="w-20 bg-[#0f0f0f] border border-[#1f1f1f] rounded-lg px-3 py-2 text-xs font-mono text-zinc-300 outline-none focus:border-[#e8400c]/40 text-center" />
            </div>
          </div>
        ))}

        <div className="grid grid-cols-3 gap-3 mt-2">
          {[
            { label: 'Win', value: win,  color: '#10b981' },
            { label: 'Draw', value: draw, color: '#e8400c' },
            { label: 'Loss', value: loss, color: '#ef4444' },
          ].map(({ label, value, color }) => (
            <div key={label} className="p-4 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl flex flex-col items-center gap-1">
              <span className="text-[10px] text-zinc-600 uppercase tracking-widest">{label}</span>
              <span className="text-2xl font-bold font-mono" style={{ color }}>
                {value >= 0 ? '+' : ''}{value}
              </span>
              <span className="text-[10px] text-zinc-700 font-mono">{myElo + value}</span>
            </div>
          ))}
        </div>

        <div className="p-4 bg-[#111] border border-[#1f1f1f] rounded-xl">
          <p className="text-[10px] text-zinc-600 uppercase tracking-widest mb-1">Expected Score</p>
          <p className="text-sm text-zinc-400">
            You are expected to score <span className="text-zinc-200 font-semibold font-mono">{(expected(myElo, oppElo) * 100).toFixed(1)}%</span> against this opponent.
          </p>
        </div>
      </div>
    </div>
  );
}
