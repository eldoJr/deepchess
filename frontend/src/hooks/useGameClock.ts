'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface TimeControl {
  /** URL-safe identifier, e.g. "3+2" or "unlimited". */
  id: string;
  /** Starting time per side in seconds (0 = unlimited). */
  initial: number;
  /** Seconds added after each move. */
  increment: number;
  /** Short label, e.g. "3+2". */
  label: string;
  /** Human label, e.g. "3 min". */
  display: string;
  category: 'Bullet' | 'Blitz' | 'Rapid' | 'Classical' | 'Casual';
}

/** The single list of time controls used by every play mode. */
export const TIME_CONTROLS: readonly TimeControl[] = [
  { id: '1+0', initial: 60, increment: 0, label: '1+0', display: '1 min', category: 'Bullet' },
  { id: '2+1', initial: 120, increment: 1, label: '2+1', display: '2+1', category: 'Bullet' },
  { id: '3+0', initial: 180, increment: 0, label: '3+0', display: '3 min', category: 'Blitz' },
  { id: '3+2', initial: 180, increment: 2, label: '3+2', display: '3+2', category: 'Blitz' },
  { id: '5+0', initial: 300, increment: 0, label: '5+0', display: '5 min', category: 'Blitz' },
  { id: '10+0', initial: 600, increment: 0, label: '10+0', display: '10 min', category: 'Rapid' },
  { id: '10+5', initial: 600, increment: 5, label: '10+5', display: '10+5', category: 'Rapid' },
  { id: '15+10', initial: 900, increment: 10, label: '15+10', display: '15+10', category: 'Rapid' },
  { id: '30+0', initial: 1800, increment: 0, label: '30+0', display: '30 min', category: 'Classical' },
  { id: 'unlimited', initial: 0, increment: 0, label: 'Unlimited', display: 'Unlimited', category: 'Casual' },
];

export const UNLIMITED: TimeControl = TIME_CONTROLS[TIME_CONTROLS.length - 1];

export function timeControlById(id: string | null | undefined, fallback: TimeControl = UNLIMITED): TimeControl {
  return TIME_CONTROLS.find((t) => t.id === id) ?? fallback;
}

export type ClockSide = 'white' | 'black';

interface Times {
  white: number;
  black: number;
}

/** Display refresh rate while a clock runs. 100ms keeps tenths accurate. */
const TICK_MS = 100;

/**
 * Chess clock with millisecond accounting.
 *
 * Remaining time is stored in ms and the running side is charged the exact
 * wall-clock time between switches (no whole-second rounding), so fast moves
 * cost what they really took. `times` is exposed in seconds (fractional).
 * Timeout fires exactly once per game.
 */
export function useGameClock(tc: TimeControl, onTimeout: (side: ClockSide) => void) {
  const unlimited = tc.initial === 0;

  const remaining = useRef<Times>({ white: tc.initial * 1000, black: tc.initial * 1000 });
  const activeRef = useRef<ClockSide | null>(null);
  const pausedRef = useRef(false);
  /** performance.now() when the active side's current stint began (null when not running). */
  const stintStart = useRef<number | null>(null);
  const timedOut = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const incrementRef = useRef(tc.increment * 1000);
  const unlimitedRef = useRef(unlimited);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;
  incrementRef.current = tc.increment * 1000;
  unlimitedRef.current = unlimited;

  const [times, setTimes] = useState<Times>({ white: tc.initial, black: tc.initial });
  const [active, setActive] = useState<ClockSide | null>(null);
  const [paused, setPaused] = useState(false);

  /** Charges the running side for time elapsed since its stint began. */
  const settle = useCallback(() => {
    const side = activeRef.current;
    if (!side || stintStart.current === null) return;
    const now = performance.now();
    remaining.current = { ...remaining.current, [side]: Math.max(0, remaining.current[side] - (now - stintStart.current)) };
    stintStart.current = now;
  }, []);

  const publish = useCallback(() => {
    setTimes({ white: remaining.current.white / 1000, black: remaining.current.black / 1000 });
  }, []);

  const stopTimer = useCallback(() => {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
  }, []);

  const tick = useCallback(() => {
    settle();
    publish();
    const side = activeRef.current;
    if (side && remaining.current[side] <= 0 && !timedOut.current) {
      timedOut.current = true;
      stopTimer();
      stintStart.current = null;
      onTimeoutRef.current(side);
    }
  }, [settle, publish, stopTimer]);

  const run = useCallback(
    (side: ClockSide) => {
      if (unlimitedRef.current || timedOut.current) return;
      activeRef.current = side;
      setActive(side);
      if (pausedRef.current) return;
      stintStart.current = performance.now();
      stopTimer();
      timer.current = setInterval(tick, TICK_MS);
    },
    [tick, stopTimer],
  );

  /** Starts (or restarts) the clock for `firstSide` without adding increment. */
  const start = useCallback((firstSide: ClockSide) => run(firstSide), [run]);

  /** `justMoved` finished their move: charge them, add increment, start the opponent. */
  const switchSide = useCallback(
    (justMoved: ClockSide) => {
      if (unlimitedRef.current || timedOut.current) return;
      if (activeRef.current === justMoved) settle();
      remaining.current = { ...remaining.current, [justMoved]: remaining.current[justMoved] + incrementRef.current };
      publish();
      run(justMoved === 'white' ? 'black' : 'white');
    },
    [settle, publish, run],
  );

  const pause = useCallback(() => {
    if (pausedRef.current) return;
    settle();
    publish();
    stintStart.current = null;
    stopTimer();
    pausedRef.current = true;
    setPaused(true);
  }, [settle, publish, stopTimer]);

  const resume = useCallback(() => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    setPaused(false);
    const side = activeRef.current;
    if (side) run(side);
  }, [run]);

  const stop = useCallback(() => {
    settle();
    publish();
    stintStart.current = null;
    stopTimer();
    activeRef.current = null;
    setActive(null);
  }, [settle, publish, stopTimer]);

  const reset = useCallback(
    (next: TimeControl) => {
      stopTimer();
      remaining.current = { white: next.initial * 1000, black: next.initial * 1000 };
      stintStart.current = null;
      activeRef.current = null;
      pausedRef.current = false;
      timedOut.current = false;
      unlimitedRef.current = next.initial === 0;
      incrementRef.current = next.increment * 1000;
      setActive(null);
      setPaused(false);
      publish();
    },
    [stopTimer, publish],
  );

  // A different time control before the clock has started re-seeds both sides.
  const tcKey = `${tc.initial}+${tc.increment}`;
  const seededKey = useRef(tcKey);
  useEffect(() => {
    if (seededKey.current === tcKey) return;
    seededKey.current = tcKey;
    if (activeRef.current === null) reset(tc);
  }, [tcKey, tc, reset]);

  useEffect(() => stopTimer, [stopTimer]);

  return { times, active, paused, start, switchSide, pause, resume, stop, reset, unlimited };
}

/** m:ss, or s.t (tenths) under ten seconds. */
export function formatTime(secs: number): string {
  if (secs <= 0) return '0:00';
  if (secs < 10) return `0:0${Math.floor(secs)}.${Math.floor((secs * 10) % 10)}`;
  const whole = Math.ceil(secs - 0.05);
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
