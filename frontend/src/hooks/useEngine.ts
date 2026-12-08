'use client';

import { useEffect, useState } from 'react';
import { Engine, type EngineVariant } from '@/lib/engine/engine';

/**
 * Owns one Stockfish 17.1 worker for the lifetime of the calling component.
 * The returned engine is null until the worker has booted (or if it failed to start).
 *
 * variant 'max'  : strongest build the browser can run (multi-threaded NNUE when cross-origin isolated)
 * variant 'fast' : small build that starts quickly, for playing at a reduced Skill Level
 */
export function useEngine(variant: EngineVariant = 'max'): Engine | null {
  const [engine, setEngine] = useState<Engine | null>(null);

  useEffect(() => {
    const e = new Engine({ variant });
    let alive = true;
    e.ready.then(
      () => {
        if (alive) setEngine(e);
      },
      (err) => console.error('[engine]', err),
    );
    return () => {
      alive = false;
      e.destroy();
      setEngine(null);
    };
  }, [variant]);

  return engine;
}
