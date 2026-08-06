'use client';

interface Props {
  moves: string[];
}

export function GameMoveList({ moves }: Props) {
  const pairs: { n: number; w: string; b?: string }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({ n: i / 2 + 1, w: moves[i], b: moves[i + 1] });
  }

  return (
    <div className="flex-1 overflow-y-auto py-1">
      {pairs.length === 0 && (
        <p className="px-4 py-3 text-[10px] text-zinc-600">No moves yet.</p>
      )}
      {pairs.map(({ n, w, b }) => (
        <div key={n} className="flex items-center text-xs hover:bg-[#161616] transition-colors">
          <span className="w-8 shrink-0 px-2 py-1.5 font-mono text-zinc-600 text-[10px]">{n}.</span>
          <span className="flex-1 px-2 py-1.5 font-mono text-zinc-300">{w}</span>
          {b && <span className="flex-1 px-2 py-1.5 font-mono text-zinc-300">{b}</span>}
        </div>
      ))}
    </div>
  );
}
