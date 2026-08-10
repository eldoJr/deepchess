import Link from 'next/link';
import { PenSquare } from 'lucide-react';

export default function BoardEditorPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[900px] mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Tools</span>
        </div>
        <div className="flex items-center gap-3">
          <PenSquare size={18} strokeWidth={1.5} className="text-[#e8400c]" />
          <h1 className="text-2xl font-bold text-zinc-100">Board Editor</h1>
        </div>
        <p className="text-sm text-zinc-600 mt-1">Drag-and-drop position editor. Export FEN/PGN.</p>
      </div>
      <div className="p-8 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl flex flex-col items-center gap-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#e8400c]/10 border border-[#e8400c]/20 flex items-center justify-center">
          <PenSquare size={24} strokeWidth={1.5} className="text-[#e8400c]" />
        </div>
        <p className="text-zinc-400 text-sm max-w-sm">The board editor is coming soon. In the meantime, use the Analysis Board to set up positions via FEN.</p>
        <Link href="/analysis" className="h-9 px-6 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-xs font-semibold flex items-center rounded-lg transition-colors">
          Open Analysis Board
        </Link>
      </div>
    </div>
  );
}
