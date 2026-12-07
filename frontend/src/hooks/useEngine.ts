'use client';

import { useEffect, useRef, useState } from 'react';
import { Engine } from '@/lib/engine/engine';

/**
 * Owns one Stockfish worker for the lifetime of the calling component.
 * The returned engine is null until the worker has booted.
 */
export function useEngine(): Engine | null {
  const [engine, setEngine] = useState<Engine | null>(null);
  const ref = useRef<Engine | null>(null);

  useEffect(() => {
    const e = new Engine();
    ref.current = e;
    let alive = true;
    e.ready.then(() => {
      if (alive) setEngine(e);
    });
    return () => {
      alive = false;
      e.destroy();
      ref.current = null;
      setEngine(null);
    };
  }, []);

  return engine;
}
