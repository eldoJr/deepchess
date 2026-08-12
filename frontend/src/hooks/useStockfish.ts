'use client';

import { useRef, useState, useCallback, useEffect } from 'react';

export interface EngineResult {
  eval: number;        // centipawns (positive = white advantage)
  mate: number | null; // moves to mate, null if not mate
  depth: number;
  bestMove: string;    // UCI e.g. "e2e4"
  pv: string;          // principal variation UCI string
}

export interface TopLine {
  eval: number;
  mate: number | null;
  pv: string;
  multipv: number;
}

export function useStockfish() {
  const workerRef = useRef<Worker | null>(null);
  const [ready, setReady] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<EngineResult | null>(null);
  const [lines, setLines] = useState<TopLine[]>([]);
  const pendingRef = useRef<{ fen: string; depth: number } | null>(null);

  // Boot worker once
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const worker = new Worker('/stockfish.js');
    workerRef.current = worker;

    let uciOk = false;

    worker.onmessage = (e: MessageEvent<string>) => {
      const msg = e.data;

      if (msg === 'uciok') {
        worker.postMessage('setoption name MultiPV value 3');
        worker.postMessage('isready');
        return;
      }

      if (msg === 'readyok') {
        uciOk = true;
        setReady(true);
        // If a position was queued before ready
        if (pendingRef.current) {
          const { fen, depth } = pendingRef.current;
          pendingRef.current = null;
          _go(worker, fen, depth);
        }
        return;
      }

      if (!uciOk) return;

      // Parse info lines
      if (msg.startsWith('info') && msg.includes(' pv ')) {
        const multipvMatch = msg.match(/multipv (\d+)/);
        const depthMatch   = msg.match(/ depth (\d+)/);
        const pvMatch      = msg.match(/ pv (.+)/);
        const cpMatch      = msg.match(/ score cp (-?\d+)/);
        const mateMatch    = msg.match(/ score mate (-?\d+)/);

        if (!pvMatch) return;
        const multipv = multipvMatch ? parseInt(multipvMatch[1]) : 1;
        const depth   = depthMatch   ? parseInt(depthMatch[1])   : 0;
        const pv      = pvMatch[1].trim();
        const evalCp  = cpMatch   ? parseInt(cpMatch[1])   : 0;
        const mate    = mateMatch ? parseInt(mateMatch[1]) : null;

        setLines((prev) => {
          const next = [...prev];
          next[multipv - 1] = { eval: evalCp, mate, pv, multipv };
          return next;
        });

        if (multipv === 1) {
          setResult((prev) => ({
            eval: evalCp,
            mate,
            depth,
            bestMove: prev?.bestMove ?? pv.split(' ')[0],
            pv,
          }));
        }
        return;
      }

      if (msg.startsWith('bestmove')) {
        const bestMove = msg.split(' ')[1] ?? '';
        setResult((prev) => prev ? { ...prev, bestMove } : { eval: 0, mate: null, depth: 0, bestMove, pv: '' });
        setAnalyzing(false);
      }
    };

    worker.postMessage('uci');

    return () => {
      worker.postMessage('quit');
      worker.terminate();
    };
  }, []);

  function _go(worker: Worker, fen: string, depth: number) {
    setAnalyzing(true);
    setLines([]);
    worker.postMessage('stop');
    worker.postMessage(`position fen ${fen}`);
    worker.postMessage(`go depth ${depth}`);
  }

  const analyze = useCallback((fen: string, depth = 18) => {
    const worker = workerRef.current;
    if (!worker) return;
    if (!ready) {
      pendingRef.current = { fen, depth };
      return;
    }
    _go(worker, fen, depth);
  }, [ready]);

  const stop = useCallback(() => {
    workerRef.current?.postMessage('stop');
    setAnalyzing(false);
  }, []);

  return { ready, analyzing, result, lines, analyze, stop };
}
