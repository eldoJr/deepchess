'use client';

import { useEffect, useRef } from 'react';
import { useProgressStore } from '@/store/progressStore';
import { usePathname, useSearchParams } from 'next/navigation';

// ── Trickle: while active, slowly inch toward 90 ─────────────────────────────
function useTrickle() {
  const { active, progress, set } = useProgressStore();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (active && progress < 90) {
      timer.current = setInterval(() => {
        const current = useProgressStore.getState().progress;
        if (!useProgressStore.getState().active || current >= 90) {
          clearInterval(timer.current!);
          return;
        }
        // Slow down as we approach 90
        const increment = current < 30 ? 6 : current < 60 ? 3 : current < 80 ? 1.5 : 0.5;
        set(current + increment);
      }, 300);
    }
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
}

// ── Route change detection ────────────────────────────────────────────────────
function useRouteProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { start, done } = useProgressStore();
  const prev = useRef<string | null>(null);

  useEffect(() => {
    const current = pathname + searchParams.toString();
    if (prev.current === null) { prev.current = current; return; }
    if (prev.current !== current) {
      start();
      // Route has already changed by the time this fires — complete quickly
      const t = setTimeout(done, 350);
      prev.current = current;
      return () => clearTimeout(t);
    }
  }, [pathname, searchParams]); // eslint-disable-line react-hooks/exhaustive-deps
}

// ── Visual bar ────────────────────────────────────────────────────────────────
export function ProgressBar() {
  useTrickle();
  useRouteProgress();

  const { progress, visible } = useProgressStore();

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-[9999] h-[2px] pointer-events-none"
      style={{
        opacity: visible ? 1 : 0,
        transition: 'opacity 300ms ease',
      }}
    >
      {/* Track */}
      <div className="absolute inset-0 bg-transparent" />

      {/* Bar */}
      <div
        className="absolute top-0 left-0 h-full"
        style={{
          width: `${progress}%`,
          background: 'linear-gradient(90deg, #ff5a1f, #ff7a45)',
          transition: progress === 0 ? 'none' : progress === 100 ? 'width 200ms ease-out' : 'width 300ms ease',
          boxShadow: '0 0 8px 1px rgba(232,64,12,0.6)',
        }}
      />

      {/* Leading glow dot */}
      {visible && progress > 0 && progress < 100 && (
        <div
          className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full"
          style={{
            left: `calc(${progress}% - 6px)`,
            background: 'rgb(var(--primary-hover))',
            boxShadow: '0 0 10px 3px rgba(232,64,12,0.8)',
            transition: 'left 300ms ease',
          }}
        />
      )}
    </div>
  );
}
