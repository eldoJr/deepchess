'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BoardFeedback, SquareMark } from '@/components/board/Board';
import { useSound, type SoundType } from '@/hooks/useSound';
import { applyUci, type AppliedMove } from '@/lib/chess';
import { isCheckmate, playerMoveCount, sameMove, startPosition, type Puzzle } from '@/lib/puzzles';

export type SolverPhase = 'intro' | 'playing' | 'opponent' | 'wrong' | 'solved' | 'revealed';

export interface SolveResult {
  solved: boolean;
  hinted: boolean;
  timeSecs: number;
}

export interface SolverOptions {
  /** Fires once per puzzle, on the first outcome (correct finish, wrong move or revealed solution). */
  onSettled?: (result: SolveResult) => void;
  /** Hints are unavailable in set mode. */
  allowHints?: boolean;
}

const INTRO_MS = 600;
const REPLY_MS = 450;
const REVEAL_STEP_MS = 750;

function soundFor(m: AppliedMove): SoundType {
  if (m.check) return 'check';
  return m.captured ? 'capture' : 'move';
}

/** Drives a single puzzle: opponent moves, validation, hints, retry and reveal. */
export function usePuzzleSolver(puzzle: Puzzle | null, { onSettled, allowHints = true }: SolverOptions = {}) {
  const { play } = useSound();
  const start = useMemo(() => (puzzle ? startPosition(puzzle) : null), [puzzle]);
  const total = puzzle ? playerMoveCount(puzzle) : 0;

  const [fen, setFen] = useState('');
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);
  const [phase, setPhase] = useState<SolverPhase>('intro');
  const [step, setStep] = useState(0);
  const [feedback, setFeedback] = useState<BoardFeedback | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [hintLevel, setHintLevel] = useState(0);
  const [hintFen, setHintFen] = useState('');
  const [elapsedMs, setElapsedMs] = useState(0);

  const timers = useRef<number[]>([]);
  const startedAt = useRef(0);
  const settled = useRef(false);
  const hinted = useRef(false);
  const feedbackSeq = useRef(0);
  const settledCb = useRef(onSettled);
  const playRef = useRef(play);
  useEffect(() => {
    settledCb.current = onSettled;
    playRef.current = play;
  }, [onSettled, play]);

  const clearTimers = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const settle = useCallback((solved: boolean) => {
    const ms = Date.now() - startedAt.current;
    setElapsedMs(ms);
    if (settled.current) return;
    settled.current = true;
    settledCb.current?.({ solved, hinted: hinted.current, timeSecs: Math.round(ms / 1000) });
  }, []);

  const showFeedback = useCallback((square: string, kind: BoardFeedback['kind']) => {
    feedbackSeq.current += 1;
    setFeedback({ key: feedbackSeq.current, square, kind });
  }, []);

  useEffect(() => {
    clearTimers();
    settled.current = false;
    hinted.current = false;
    setStep(0);
    setFeedback(null);
    setHintLevel(0);
    setElapsedMs(0);
    if (!puzzle || !start) {
      setFen('');
      setLastMove(null);
      setPhase('intro');
      return clearTimers;
    }
    startedAt.current = Date.now();
    setFen(puzzle.fen);
    setLastMove(puzzle.lastMove.length >= 4 ? [puzzle.lastMove.slice(0, 2), puzzle.lastMove.slice(2, 4)] : null);
    setPhase('intro');
    later(() => {
      setFen(start.fen);
      setLastMove(start.lastMove);
      setPhase('playing');
      playRef.current('move');
    }, INTRO_MS);
    return clearTimers;
  }, [puzzle, start, clearTimers, later]);

  const running = phase === 'intro' || phase === 'playing' || phase === 'opponent' || phase === 'wrong';
  useEffect(() => {
    if (!running || !puzzle) return undefined;
    const id = window.setInterval(() => setElapsedMs(Date.now() - startedAt.current), 250);
    return () => window.clearInterval(id);
  }, [running, puzzle]);

  const nextIdx = 1 + step * 2;

  const move = useCallback(
    (uci: string) => {
      if (!puzzle || phase !== 'playing') return;
      const expected = puzzle.solution[nextIdx];
      const applied = applyUci(fen, uci);
      if (!expected || !applied) return;
      const matches = sameMove(uci, expected);
      const mate = !matches && isCheckmate(applied.fen);
      if (!matches && !mate) {
        showFeedback(applied.to, 'wrong');
        setShakeKey((k) => k + 1);
        setPhase('wrong');
        settle(false);
        return;
      }
      setFen(applied.fen);
      setLastMove([applied.from, applied.to]);
      showFeedback(applied.to, 'correct');
      play(soundFor(applied));
      const done = mate || nextIdx + 1 >= puzzle.solution.length;
      setStep((s) => s + 1);
      if (done) {
        setPhase('solved');
        settle(true);
        return;
      }
      setPhase('opponent');
      later(() => {
        const reply = applyUci(applied.fen, puzzle.solution[nextIdx + 1]);
        if (!reply) {
          setPhase('solved');
          settle(true);
          return;
        }
        setFen(reply.fen);
        setLastMove([reply.from, reply.to]);
        play(soundFor(reply));
        setPhase('playing');
      }, REPLY_MS);
    },
    [puzzle, phase, nextIdx, fen, showFeedback, settle, play, later],
  );

  const retry = useCallback(() => {
    if (!start || phase === 'intro') return;
    clearTimers();
    setFen(start.fen);
    setLastMove(start.lastMove);
    setStep(0);
    setFeedback(null);
    setHintLevel(0);
    setPhase('playing');
  }, [start, phase, clearTimers]);

  const reveal = useCallback(() => {
    if (!puzzle || !start || phase === 'intro') return;
    clearTimers();
    settle(false);
    setPhase('revealed');
    setFeedback(null);
    setFen(start.fen);
    setLastMove(start.lastMove);
    setStep(0);
    let cur = start.fen;
    puzzle.solution.slice(1).forEach((uci, i) => {
      later(() => {
        const m = applyUci(cur, uci);
        if (!m) return;
        cur = m.fen;
        setFen(m.fen);
        setLastMove([m.from, m.to]);
        setStep(Math.ceil((i + 1) / 2));
        play(soundFor(m));
      }, (i + 1) * REVEAL_STEP_MS);
    });
  }, [puzzle, start, phase, clearTimers, later, settle, play]);

  const hint = useCallback(() => {
    if (!allowHints || phase !== 'playing' || hintLevel >= 2) return;
    hinted.current = true;
    if (hintLevel === 0) setHintFen(fen);
    setHintLevel(hintLevel + 1);
  }, [allowHints, phase, hintLevel, fen]);

  const marks = useMemo<SquareMark[]>(() => {
    if (!puzzle || hintLevel < 2 || phase !== 'playing') return [];
    const expected = puzzle.solution[nextIdx];
    return expected ? [{ square: expected.slice(0, 2), tone: 'info' }] : [];
  }, [puzzle, hintLevel, phase, nextIdx]);

  return {
    start,
    fen,
    lastMove,
    phase,
    step,
    total,
    feedback,
    shakeKey,
    marks,
    hintLevel,
    hintFen,
    elapsedSecs: Math.floor(elapsedMs / 1000),
    move,
    retry,
    reveal,
    hint,
  };
}

export type PuzzleSolver = ReturnType<typeof usePuzzleSolver>;
