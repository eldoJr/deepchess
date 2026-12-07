'use client';
import { useEffect, useState } from 'react';
import { safeChess } from '@/lib/chess';
import { EngineAbortError, type Engine, type EngineLine } from '@/lib/engine/engine';

export const MULTIPV = 3;

interface Live {
  lines: EngineLine[];
  depth: number;
  searching: boolean;
}

const IDLE: Live = { lines: [], depth: 0, searching: false };

/** Streams MultiPV lines for `fen` while `enabled`. Restarts on every position change. */
export function useLiveEngine(engine: Engine | null, fen: string, enabled: boolean, depth: number): Live {
  const [live, setLive] = useState<Live>(IDLE);

  useEffect(() => {
    if (!engine || !enabled || safeChess(fen).isGameOver()) {
      setLive(IDLE);
      return;
    }
    let current = true;
    setLive({ lines: [], depth: 0, searching: true });
    engine
      .search(fen, {
        depth,
        multipv: MULTIPV,
        onUpdate: (lines) => {
          if (current) setLive({ lines, depth: lines[0]?.depth ?? 0, searching: true });
        },
      })
      .then((result) => {
        if (current) setLive({ lines: result.lines, depth: result.depth, searching: false });
      })
      .catch((e: unknown) => {
        if (!(e instanceof EngineAbortError)) throw e;
      });
    return () => {
      current = false;
      engine.stop();
    };
  }, [engine, fen, enabled, depth]);

  return live;
}
