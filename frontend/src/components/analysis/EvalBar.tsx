'use client';

import { useGameStore } from '@/store/gameStore';

export function EvalBar() {
  const { analysis } = useGameStore();
  const eval_ = analysis?.evaluation ?? 0;

  // Convert centipawns to percentage (clamp between -10 and +10 pawns)
  const clamped = Math.max(-1000, Math.min(1000, eval_));
  const whitePercent = 50 + (clamped / 1000) * 50;

  const displayEval = Math.abs(eval_) >= 1000
    ? `${eval_ > 0 ? '+' : '-'}M`
    : eval_ > 0
    ? `+${(eval_ / 100).toFixed(1)}`
    : (eval_ / 100).toFixed(1);

  return (
    <div className="flex flex-col items-center gap-1" style={{ height: 480 }}>
      <span className="font-mono text-[10px] text-zinc-500">{eval_ <= 0 ? displayEval : ''}</span>
      <div className="w-3 flex-1 border border-surface-border overflow-hidden flex flex-col">
        {/* Black side */}
        <div
          className="w-full bg-[#1a1a1a] transition-all duration-500"
          style={{ height: `${100 - whitePercent}%` }}
        />
        {/* White side */}
        <div
          className="w-full bg-zinc-100 transition-all duration-500"
          style={{ height: `${whitePercent}%` }}
        />
      </div>
      <span className="font-mono text-[10px] text-zinc-500">{eval_ > 0 ? displayEval : ''}</span>
    </div>
  );
}
