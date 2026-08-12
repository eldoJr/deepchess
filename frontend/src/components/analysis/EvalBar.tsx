'use client';

interface EvalBarProps {
  eval_: number;       // centipawns, positive = white
  mate: number | null;
  height?: number;
}

export function EvalBar({ eval_, mate, height = 480 }: EvalBarProps) {
  const clamped = Math.max(-1000, Math.min(1000, eval_));
  const whitePercent = 50 + (clamped / 1000) * 50;

  let display: string;
  if (mate !== null) {
    display = `M${Math.abs(mate)}`;
  } else {
    const abs = Math.abs(eval_ / 100);
    display = (eval_ >= 0 ? '+' : '-') + abs.toFixed(1);
  }

  const whiteAdv = mate !== null ? mate > 0 : eval_ >= 0;

  return (
    <div className="flex flex-col items-center gap-1 shrink-0" style={{ height }}>
      <span className="font-mono text-[10px] text-zinc-500 h-4 leading-none">
        {!whiteAdv ? display : ''}
      </span>
      <div className="w-3 flex-1 border border-[#2a2a2a] overflow-hidden flex flex-col rounded-sm">
        <div
          className="w-full bg-[#1a1a1a] transition-all duration-500"
          style={{ height: `${100 - whitePercent}%` }}
        />
        <div
          className="w-full bg-zinc-100 transition-all duration-500"
          style={{ height: `${whitePercent}%` }}
        />
      </div>
      <span className="font-mono text-[10px] text-zinc-500 h-4 leading-none">
        {whiteAdv ? display : ''}
      </span>
    </div>
  );
}
