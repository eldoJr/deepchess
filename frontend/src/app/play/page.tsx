import { RequireAuth } from '@/components/layout/RequireAuth';
import { BotGrid } from '@/components/play/BotGrid';

export default function PlayPage() {
  return (
    <RequireAuth>
      <div className="flex-1 flex flex-col">
        <div className="border-b border-[#1f1f1f]">
          <div className="max-w-screen-xl mx-auto px-6 py-8">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-1 h-3 bg-[#e8400c]" />
              <span className="text-[10px] font-medium tracking-widest uppercase text-zinc-500">Play vs AI</span>
            </div>
            <h1 className="text-2xl font-bold text-zinc-100 tracking-tight">Choose Your Opponent</h1>
            <p className="text-sm text-zinc-500 mt-1">10 bots from 100 to 3200 rating. Pick your challenge.</p>
          </div>
        </div>
        <div className="max-w-screen-xl mx-auto px-6 py-8 w-full">
          <BotGrid />
        </div>
      </div>
    </RequireAuth>
  );
}
