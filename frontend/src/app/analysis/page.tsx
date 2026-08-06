import { ChessBoard } from '@/components/board/ChessBoard';
import { AnalysisPanel } from '@/components/analysis/AnalysisPanel';
import { ChatPanel } from '@/components/chat/ChatPanel';

export default function AnalysisPage() {
  return (
    <div className="flex h-screen gap-4 p-4">
      <div className="flex flex-col gap-4 flex-1">
        <ChessBoard />
      </div>
      <div className="flex flex-col gap-4 w-80">
        <AnalysisPanel />
        <ChatPanel />
      </div>
    </div>
  );
}
