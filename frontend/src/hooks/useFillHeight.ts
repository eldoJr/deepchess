'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';

interface Options {
  /** Never shrink below this many px; the page scrolls instead. */
  min?: number;
  /** Breathing room kept under the element. */
  bottom?: number;
}

/**
 * Publishes the space between the element's top edge and the bottom of the viewport as the
 * CSS variable `--fill-h`. Stylesheets decide where to use it (e.g. only in the wide layout).
 * Tracks resizes and layout shifts above the element (wrapping headers, banners).
 */
export function useFillHeight<T extends HTMLElement>({ min = 560, bottom = 24 }: Options = {}): RefObject<T> {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      el.style.setProperty('--fill-h', `${Math.max(min, Math.floor(window.innerHeight - top - bottom))}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.documentElement);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [min, bottom]);

  return ref;
}
