'use client';

import { useState } from 'react';
import { apiClient } from '@/lib/api/client';
import { Cpu, Loader2 } from 'lucide-react';

const DEFAULT_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export default function NextMovePage() {
  const [fen, setFen] = useState(DEFAULT_FEN);
  const [depth, setDepth] = useState(18);
  const [result, setResult] = useState<{ bestMove: string; eval: number; line: string[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function analyze() {
    setLoading(true); setError(''); setResult(null);
    try {
      const data = await apiClient.post<any>('/analysis/position', { fen, depth });
      setResult({ bestMove: data.bestMove ?? '—', eval: data.eval ?? 0, line: data.line ?? [] });
    } catch (e: any) {
      setError(e.message ?? 'Analysis failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[700px] mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-0.5 h-4 bg-[#e8400c]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Tools</span>
        </div>
        <div className="flex items-center gap-3">
          <Cpu size={18} strokeWidth={1.5} className="text-[#e8400c]" />
          <h1 className="text-2xl font-bold text-zinc-100">Next Move</h1>
        </div>
        <p className="text-sm text-zinc-600 mt-1">Engine-best continuation from any FEN.</p>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">FEN Position</label>
          <textarea
            value={fen}
            onChange={(e) => setFen(e.target.value)}
            rows={2}
            className="bg-[#0f0f0f] border border-[#1f1f1f] rounded-xl px-4 py-3 text-xs font-mono text-zinc-300 placeholder-zinc-700 outline-none focus:border-[#e8400c]/40 resize-none transition-colors"
          />
        </div>

        <div className="flex items-center gap-4">
          <div className="flex flex-col gap-2 flex-1">
            <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Depth: {depth}</label>
            <input type="range" min={5} max={25} value={depth} onChange={(e) => setDepth(Number(e.target.value))}
              className="accent-[#e8400c]" />
          </div>
          <button onClick={analyze} disabled={loading || !fen.trim()}
            className="h-10 px-6 bg-[#e8400c] hover:bg-[#ff4d1a] disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-2 rounded-xl transition-colors mt-5">
            {loading ? <Loader2 size={13} className="animate-spin" /> : <Cpu size={13} strokeWidth={2} />}
            Analyze
          </button>
        </div>

        {error && <p className="text-xs text-red-400 bg-red-400/10 border border-red-400/20 rounded-xl px-4 py-3">{error}</p>}

        {result && (
          <div className="p-5 bg-[#0f0f0f] border border-[#1f1f1f] rounded-2xl flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-[#161616] rounded-xl">
                <p className="text-[10px] text-zinc-600 uppercase tracking-widest mb-1">Best Move</p>
                <p className="text-xl font-bold text-[#e8400c] font-mono">{result.bestMove}</p>
              </div>
              <div className="p-3 bg-[#161616] rounded-xl">
                <p className="text-[10px] text-zinc-600 uppercase tracking-widest mb-1">Evaluation</p>
                <p className={`text-xl font-bold font-mono ${result.eval >= 0 ? 'text-zinc-100' : 'text-zinc-400'}`}>
                  {result.eval >= 0 ? '+' : ''}{(result.eval / 100).toFixed(2)}
                </p>
              </div>
            </div>
            {result.line.length > 0 && (
              <div>
                <p className="text-[10px] text-zinc-600 uppercase tracking-widest mb-2">Best Line</p>
                <p className="text-xs font-mono text-zinc-400 leading-relaxed">{result.line.join(' ')}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
