'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiClient } from '@/lib/api/client';
import { Target, CheckCircle2, XCircle, ChevronRight } from 'lucide-react';

interface Puzzle { id: string; fen: string; rating: number; themes: string[]; }

function Sk({ className }: { className?: string }) {
  return <div className={`animate-pulse bg-[#1a1a1a] rounded-lg ${className}`} />;
}

export default function PuzzlesPage() {
  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  const [idx, setIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<'correct' | 'wrong' | null>(null);
  const [solved, setSolved] = useState(0);
  const [attempted, setAttempted] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    apiClient.get<Puzzle[]>('/puzzles/random?limit=10')
      .then(setPuzzles).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const puzzle = puzzles[idx] ?? null;

  function attempt(correct: boolean) {
    setResult(correct ? 'correct' : 'wrong');
    setAttempted((a) => a + 1);
    if (correct) setSolved((s) => s + 1);
    if (puzzle) apiClient.post('/puzzles/attempt', { puzzleId: puzzle.id, solved: correct, timeSecs: 0 }).catch(() => {});
    setTimeout(() => {
      setResult(null);
      setIdx((i) => (i + 1 < puzzles.length ? i + 1 : 0));
    }, 1000);
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] px-8 py-8 max-w-[900px] mx-auto">
      <div className="mb-8 flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="w-0.5 h-4 bg-[#e8400c]" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Train · Tactics</span>
          </div>
          <h1 className="text-2xl font-bold text-zinc-100">Puzzles</h1>
          <p className="text-sm text-zinc-600 mt-1">Curated puzzles, unlimited. Elo-tracked.</p>
        </div>
        <div className="flex items-center gap-4 text-xs text-zinc-500">
          <span><span className="text-emerald-400 font-bold font-mono">{solved}</span> solved</span>
          <span><span className="text-zinc-300 font-bold font-mono">{attempted}</span> attempted</span>
          {attempted > 0 && <span><span className="text-[#e8400c] font-bold font-mono">{Math.round((solved / attempted) * 100)}%</span> acc</span>}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Sk className="aspect-square w-full max-w-md" />
          <div className="flex flex-col gap-3"><Sk className="h-8 w-32" /><Sk className="h-4 w-48" /><Sk className="h-10 w-full mt-4" /><Sk className="h-10 w-full" /></div>
        </div>
      ) : !puzzle ? (
        <p className="text-zinc-600 text-sm text-center py-20">No puzzles available yet.</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <div className="relative">
            <div className="aspect-square w-full max-w-md border border-[#2a2a2a] rounded-xl overflow-hidden">
              <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
                {Array.from({ length: 64 }).map((_, i) => {
                  const r = Math.floor(i / 8), c = i % 8;
                  return <div key={i} style={{ background: (r + c) % 2 === 0 ? '#f0d9b5' : '#b58863' }} />;
                })}
              </div>
            </div>
            {result && (
              <div className="absolute inset-0 rounded-xl flex items-center justify-center bg-black/60">
                {result === 'correct'
                  ? <CheckCircle2 size={64} className="text-emerald-400" strokeWidth={1.5} />
                  : <XCircle size={64} className="text-red-400" strokeWidth={1.5} />}
              </div>
            )}
          </div>
          <div className="flex flex-col gap-5">
            <div className="p-4 bg-[#0f0f0f] border border-[#1f1f1f] rounded-xl">
              <div className="flex items-center gap-2 mb-2">
                <Target size={14} strokeWidth={1.75} className="text-[#e8400c]" />
                <span className="text-xs font-bold text-zinc-300">Puzzle {idx + 1} / {puzzles.length}</span>
              </div>
              <p className="text-[11px] text-zinc-600">Rating: <span className="text-zinc-300 font-mono font-bold">{puzzle.rating}</span></p>
              {puzzle.themes?.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {puzzle.themes.slice(0, 4).map((t) => (
                    <span key={t} className="text-[9px] px-2 py-0.5 bg-[#1a1a1a] text-zinc-500 rounded-full capitalize">{t}</span>
                  ))}
                </div>
              )}
            </div>
            <p className="text-sm text-zinc-400 font-medium">Find the best continuation.</p>
            <div className="flex flex-col gap-2">
              <button onClick={() => attempt(true)} className="h-11 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 hover:border-emerald-500/40 text-emerald-400 text-xs font-semibold flex items-center justify-center gap-2 rounded-xl transition-all">
                <CheckCircle2 size={14} strokeWidth={2} /> Mark as Solved
              </button>
              <button onClick={() => attempt(false)} className="h-11 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/40 text-red-400 text-xs font-semibold flex items-center justify-center gap-2 rounded-xl transition-all">
                <XCircle size={14} strokeWidth={2} /> I Got It Wrong
              </button>
              <button onClick={() => setIdx((i) => (i + 1 < puzzles.length ? i + 1 : 0))} className="h-9 border border-[#2a2a2a] hover:border-zinc-600 text-zinc-600 hover:text-zinc-300 text-xs font-medium flex items-center justify-center gap-2 rounded-xl transition-all">
                Skip <ChevronRight size={12} strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
