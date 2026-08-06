'use client';

import { useGameStore } from '@/store/gameStore';
import { useStockfish } from '@/hooks/useStockfish';

export function AnalysisPanel() {
  const { fen, analysis } = useGameStore();
  const { isAnalyzing, startAnalysis } = useStockfish();

  return (
    <div className="bg-zinc-900 rounded-lg p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-sm uppercase tracking-wider text-zinc-400">Engine</h2>
        <button
          onClick={() => startAnalysis(fen)}
          disabled={isAnalyzing}
          className="text-xs px-3 py-1 bg-amber-500 text-black rounded font-medium disabled:opacity-50"
        >
          {isAnalyzing ? 'Analyzing…' : 'Analyze'}
        </button>
      </div>

      {analysis && (
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-zinc-400">Evaluation</span>
            <span className="font-mono font-bold text-amber-400">
              {analysis.evaluation > 0 ? `+${analysis.evaluation}` : analysis.evaluation}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Best move</span>
            <span className="font-mono">{analysis.bestMove}</span>
          </div>
          {analysis.explanation && (
            <p className="text-zinc-300 text-xs leading-relaxed border-t border-zinc-800 pt-2">
              {analysis.explanation}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
