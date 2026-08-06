import { useState, useRef, useCallback } from 'react';
import { useGameStore } from '@/store/gameStore';
import { apiClient } from '@/lib/api/client';

export function useStockfish() {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const { setAnalysis } = useGameStore();

  const startAnalysis = useCallback(async (fen: string, depth = 20) => {
    setIsAnalyzing(true);

    if (!workerRef.current) {
      workerRef.current = new Worker('/stockfish.js');
    }

    const worker = workerRef.current;

    worker.postMessage('uci');
    worker.postMessage(`position fen ${fen}`);
    worker.postMessage(`go depth ${depth}`);

    worker.onmessage = async (e: MessageEvent<string>) => {
      if (!e.data.startsWith('bestmove')) return;

      const bestMove = e.data.split(' ')[1];
      setIsAnalyzing(false);

      try {
        const result = await apiClient.post<{ evaluation: number; bestMove: string; explanation: string }>(
          '/analysis/position',
          { fen, depth }
        );
        setAnalysis({ ...result, bestMove });
      } catch {
        setAnalysis({ evaluation: 0, bestMove });
      }
    };
  }, [setAnalysis]);

  return { isAnalyzing, startAnalysis };
}
