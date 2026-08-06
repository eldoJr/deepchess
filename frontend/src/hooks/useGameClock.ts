import { useRef, useState, useCallback, useEffect } from 'react';

export interface TimeControl { initial: number; increment: number; label: string }

export const TIME_CONTROLS: TimeControl[] = [
  { initial: 60,    increment: 0,  label: '1+0 Bullet'    },
  { initial: 120,   increment: 1,  label: '2+1 Bullet'    },
  { initial: 180,   increment: 2,  label: '3+2 Blitz'     },
  { initial: 300,   increment: 0,  label: '5+0 Blitz'     },
  { initial: 600,   increment: 5,  label: '10+5 Rapid'    },
  { initial: 900,   increment: 10, label: '15+10 Rapid'   },
  { initial: 1800,  increment: 20, label: '30+20 Classical'},
  { initial: 0,     increment: 0,  label: 'Unlimited'     },
];

export type ClockSide = 'white' | 'black';

interface ClockState { white: number; black: number }

export function useGameClock(tc: TimeControl, onTimeout: (side: ClockSide) => void) {
  const unlimited = tc.initial === 0;
  const [times, setTimes] = useState<ClockState>({ white: tc.initial, black: tc.initial });
  const [active, setActive] = useState<ClockSide | null>(null);
  const [paused, setPaused] = useState(false);

  const tickRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeRef  = useRef<ClockSide | null>(null);
  const pausedRef  = useRef(false);
  const timesRef   = useRef<ClockState>({ white: tc.initial, black: tc.initial });

  activeRef.current = active;
  pausedRef.current = paused;

  const stopTick = useCallback(() => {
    if (tickRef.current) { clearInterval(tickRef.current); tickRef.current = null; }
  }, []);

  const startTick = useCallback(() => {
    if (unlimited) return;
    stopTick();
    tickRef.current = setInterval(() => {
      const side = activeRef.current;
      if (!side || pausedRef.current) return;
      setTimes((prev) => {
        const next = { ...prev, [side]: Math.max(0, prev[side] - 1) };
        timesRef.current = next;
        if (next[side] === 0) {
          stopTick();
          onTimeout(side);
        }
        return next;
      });
    }, 1000);
  }, [unlimited, stopTick, onTimeout]);

  // Switch active side + apply increment to the side that just moved
  const switchSide = useCallback((justMoved: ClockSide) => {
    if (unlimited) return;
    setTimes((prev) => {
      const incremented = { ...prev, [justMoved]: prev[justMoved] + tc.increment };
      timesRef.current = incremented;
      return incremented;
    });
    const next: ClockSide = justMoved === 'white' ? 'black' : 'white';
    setActive(next);
    activeRef.current = next;
    startTick();
  }, [unlimited, tc.increment, startTick]);

  const pause  = useCallback(() => { setPaused(true);  pausedRef.current = true;  }, []);
  const resume = useCallback(() => { setPaused(false); pausedRef.current = false; }, []);
  const stop   = useCallback(() => { stopTick(); setActive(null); activeRef.current = null; }, [stopTick]);

  const start = useCallback((firstSide: ClockSide) => {
    setActive(firstSide);
    activeRef.current = firstSide;
    startTick();
  }, [startTick]);

  const reset = useCallback((newTc: TimeControl) => {
    stopTick();
    const t = { white: newTc.initial, black: newTc.initial };
    setTimes(t);
    timesRef.current = t;
    setActive(null);
    setPaused(false);
  }, [stopTick]);

  useEffect(() => () => stopTick(), [stopTick]);

  return { times, active, paused, start, switchSide, pause, resume, stop, reset, unlimited };
}

export function formatTime(secs: number): string {
  if (secs <= 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
