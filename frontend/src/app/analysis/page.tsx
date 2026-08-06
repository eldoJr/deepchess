import { ChessBoard } from '@/components/board/ChessBoard';
import { AnalysisPanel } from '@/components/analysis/AnalysisPanel';
import { ChatPanel } from '@/components/chat/ChatPanel';
import { MoveList } from '@/components/analysis/MoveList';
import { EvalBar } from '@/components/analysis/EvalBar';

export default function AnalysisPage() {
  return (
    <div className="flex-1 flex overflow-hidden" style={{ height: '100vh' }}>

      {/* Left sidebar — move list */}
      <aside className="w-56 border-r border-surface-border flex flex-col bg-surface shrink-0">
        <div className="px-4 h-10 flex items-center border-b border-surface-border">
          <span className="text-[10px] font-semibold tracking-widest uppercase text-zinc-500">Moves</span>
        </div>
        <MoveList />
      </aside>

      {/* Center — board + eval bar */}
      <main className="flex-1 flex items-center justify-center bg-[#0a0a0a] p-6 gap-3 overflow-hidden">
        <EvalBar />
        <div className="flex flex-col gap-0">
          {/* Player black */}
          <div className="h-9 flex items-center gap-2 px-3 bg-surface border border-surface-border border-b-0">
            <span className="w-4 h-4 bg-zinc-800 border border-zinc-600 flex items-center justify-center">
              <span className="text-[8px] text-zinc-300">♟</span>
            </span>
            <span className="text-xs font-medium text-zinc-300">Black</span>
            <span className="ml-auto font-mono text-xs text-zinc-500">2400</span>
          </div>
          <ChessBoard />
          {/* Player white */}
          <div className="h-9 flex items-center gap-2 px-3 bg-surface border border-surface-border border-t-0">
            <span className="w-4 h-4 bg-zinc-100 border border-zinc-300 flex items-center justify-center">
              <span className="text-[8px] text-zinc-800">♙</span>
            </span>
            <span className="text-xs font-medium text-zinc-300">White</span>
            <span className="ml-auto font-mono text-xs text-zinc-500">2400</span>
          </div>
        </div>
      </main>

      {/* Right sidebar — engine + chat */}
      <aside className="w-72 border-l border-surface-border flex flex-col bg-surface shrink-0 overflow-hidden">
        <AnalysisPanel />
        <div className="border-t border-surface-border flex-1 flex flex-col min-h-0">
          <ChatPanel />
        </div>
      </aside>

    </div>
  );
}
