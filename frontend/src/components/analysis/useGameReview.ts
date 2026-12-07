'use client';
import { useEffect, useState } from 'react';
import { EngineAbortError, type Engine } from '@/lib/engine/engine';
import type { PlyRecord, Score } from '@/lib/chess';
import { REVIEW_DEPTH, summarise, terminalScore, type ReviewResult } from './review';

interface Job {
  startFen: string;
  plies: PlyRecord[];
}

/** Evaluates every position of a line one after another and classifies each move. */
export function useGameReview(engine: Engine | null) {
  const [job, setJob] = useState<Job | null>(null);
  const [done, setDone] = useState(0);
  const [result, setResult] = useState<ReviewResult | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!job || !engine) return;
    let cancelled = false;
    const fens = [job.startFen, ...job.plies.map((p) => p.fenAfter)];
    const scores: Score[] = [];
    const best: (string | null)[] = [];
    (async () => {
      for (const fen of fens) {
        const exact = terminalScore(fen);
        if (exact) {
          scores.push(exact);
          best.push(null);
        } else {
          const r = await engine.search(fen, { depth: REVIEW_DEPTH, multipv: 1 });
          if (cancelled) return;
          scores.push(r.score);
          best.push(r.bestMove);
        }
        setDone(scores.length);
      }
      setResult(summarise(job.plies, scores, best));
      setJob(null);
    })().catch((e: unknown) => {
      if (cancelled || e instanceof EngineAbortError) return;
      setFailed(true);
      setJob(null);
    });
    return () => {
      cancelled = true;
      engine.stop();
    };
  }, [job, engine]);

  return {
    running: job !== null,
    total: job ? job.plies.length + 1 : 0,
    done,
    result,
    failed,
    start: (startFen: string, plies: PlyRecord[]) => {
      setDone(0);
      setFailed(false);
      setResult(null);
      setJob({ startFen, plies });
    },
    cancel: () => setJob(null),
  };
}
