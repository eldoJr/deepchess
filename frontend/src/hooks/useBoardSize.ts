'use client';

import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

interface Options {
  /** Pixels reserved around the board inside the container (rows, padding). */
  reservedX?: number;
  reservedY?: number;
  min?: number;
  max?: number;
}

/** Largest square (multiple of 8) that fits the container, tracked with ResizeObserver. */
export function useBoardSize<T extends HTMLElement>(
  { reservedX = 0, reservedY = 0, min = 256, max = 760 }: Options = {},
): [RefObject<T>, number] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState(480);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth - reservedX;
      const h = el.clientHeight - reservedY;
      const fit = Math.floor(Math.min(w, h) / 8) * 8;
      setSize(Math.max(min, Math.min(max, fit)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [reservedX, reservedY, min, max]);

  return [ref as RefObject<T>, size];
}
