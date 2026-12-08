'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import type { Arrow, BoardFeedback, SquareMark } from '@/components/board/Board';
import { ResponsiveBoard } from '@/components/board/ResponsiveBoard';
import { Button, Tag } from '@/components/ui';
import { useSound } from '@/hooks/useSound';
import { applyUci, MOVE_CLASS_META } from '@/lib/chess';
import type { Engine } from '@/lib/engine/engine';
import { gradeMove, type Grade } from '@/lib/training/grade';
import { lineSteps } from '@/lib/training/line';
import type { MinedPosition } from '@/lib/training/types';
import { PlaybackControls } from './PlaybackControls';
import { TrainerResult } from './TrainerResult';

type Phase = 'asking' | 'grading' | 'resolved';

interface PositionTrainerProps {
  position: MinedPosition;
  engine: Engine | null;
  /** Tries before the answer is revealed. */
  maxTries: number;
  /** A move passes when it gives up fewer win-chance points than this. */
  tolerance: number;
  eyebrow: string;
  verdict: { good: string; bad: string };
  /** Start the best-line playback by itself once resolved. */
  autoPlayback?: boolean;
  nextLabel: string;
  onResolved: (success: boolean) => void;
  onNext: () => void;
  /** Shown under the result once the position is resolved. */
  resolvedExtra?: ReactNode;
}

const REVERT_MS = 900;
const AUTOPLAY_DELAY_MS = 1300;
const STEP_MS = 1000;

const BAD = 'rgb(var(--bad) / 0.85)';
const GOOD = 'rgb(var(--good) / 0.9)';

/**
 * One mined position: the user plays a move, the engine grades it, and the
 * result is explained. Shared by Blunder Shield and Blunder Training.
 */
export function PositionTrainer({
  position,
  engine,
  maxTries,
  tolerance,
  eyebrow,
  verdict,
  autoPlayback = false,
  nextLabel,
  onResolved,
  onNext,
  resolvedExtra,
}: PositionTrainerProps) {
  const { play } = useSound();
  const [phase, setPhase] = useState<Phase>('asking');
  const [fen, setFen] = useState(position.fen);
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);
  const [tries, setTries] = useState(0);
  const [feedback, setFeedback] = useState<BoardFeedback | null>(null);
  const [errorKey, setErrorKey] = useState(0);
  const [grade, setGrade] = useState<Grade | null>(null);
  const [success, setSuccess] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [playIndex, setPlayIndex] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const alive = useRef(true);
  const timers = useRef<number[]>([]);

  const steps = useMemo(() => lineSteps(position.fen, position.bestLine), [position]);
  const color = position.playerColor;
  const bestFrom = position.bestUci.slice(0, 2);
  const bestTo = position.bestUci.slice(2, 4);

  useEffect(() => {
    alive.current = true;
    const pending = timers;
    return () => {
      alive.current = false;
      pending.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(() => alive.current && fn(), ms));
  }, []);

  useEffect(() => {
    if (!playing || playIndex === null) return;
    if (playIndex >= steps.length - 1) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setPlayIndex((i) => (i ?? 0) + 1), STEP_MS);
    return () => window.clearTimeout(t);
  }, [playing, playIndex, steps.length]);

  const startPlayback = useCallback(() => {
    setPlayIndex(0);
    setPlaying(true);
  }, []);

  const resolve = useCallback(
    (ok: boolean) => {
      setSuccess(ok);
      setPhase('resolved');
      play(ok ? 'promote' : 'end');
      onResolved(ok);
      if (autoPlayback) later(startPlayback, AUTOPLAY_DELAY_MS);
    },
    [autoPlayback, later, onResolved, play, startPlayback],
  );

  const backToStart = useCallback(() => {
    setFen(position.fen);
    setLastMove(null);
    setFeedback(null);
  }, [position.fen]);

  const handleMove = useCallback(
    async (uci: string) => {
      if (phase !== 'asking' || !engine) return;
      const applied = applyUci(position.fen, uci);
      if (!applied) return;
      setFen(applied.fen);
      setLastMove([applied.from, applied.to]);
      setPhase('grading');
      setNotice(null);
      play(applied.captured ? 'capture' : 'move');

      let result: Grade | null = null;
      try {
        result = await gradeMove(engine, position, uci);
      } catch {
        result = null;
      }
      if (!alive.current) return;
      if (!result) {
        backToStart();
        setPhase('asking');
        setNotice('The engine was interrupted. Try that move again.');
        return;
      }
      setGrade(result);
      const passed = result.isBest || result.loss < tolerance;
      const used = tries + 1;
      setTries(used);
      const key = `${position.id}:${used}`;
      if (passed) {
        setFeedback({ key, square: applied.to, kind: result.isBest ? 'best' : 'correct' });
        resolve(true);
        return;
      }
      setFeedback({ key, square: applied.to, kind: 'wrong' });
      setErrorKey((k) => k + 1);
      if (used < maxTries) {
        const left = maxTries - used;
        setNotice(`${result.san} gives up ${Math.round(result.loss)} points. ${left} ${left === 1 ? 'try' : 'tries'} left.`);
        later(() => {
          backToStart();
          setPhase('asking');
        }, REVERT_MS);
        return;
      }
      later(backToStart, REVERT_MS);
      resolve(false);
    },
    [phase, engine, position, play, tolerance, tries, maxTries, resolve, backToStart, later],
  );

  const stepPlayback = useCallback(
    (delta: 1 | -1) => {
      setPlaying(false);
      setPlayIndex((i) => Math.max(0, Math.min(steps.length - 1, (i ?? 0) + delta)));
    },
    [steps.length],
  );

  const togglePlayback = useCallback(() => {
    if (playing) setPlaying(false);
    else if (playIndex === null || playIndex >= steps.length - 1) startPlayback();
    else setPlaying(true);
  }, [playing, playIndex, steps.length, startPlayback]);

  const inPlayback = playIndex !== null;
  const shown = inPlayback ? steps[playIndex] : null;
  const showArrows = phase === 'resolved' && !success && !inPlayback;
  const arrows: Arrow[] = showArrows
    ? [
        ...(grade && !grade.isBest ? [{ from: grade.uci.slice(0, 2), to: grade.uci.slice(2, 4), color: BAD }] : []),
        { from: bestFrom, to: bestTo, color: GOOD },
      ]
    : [];
  const hint = phase === 'asking' && tries >= 2 && maxTries > 2;
  const marks: SquareMark[] = hint ? [{ square: bestFrom, tone: 'primary' }] : [];
  const meta = MOVE_CLASS_META[position.class];
  const turnLabel = color === 'white' ? 'White' : 'Black';
  const ready = engine !== null;

  return (
    <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,640px)_minmax(300px,360px)]">
      <ResponsiveBoard
        max={640}
        fen={shown ? shown.fen : fen}
        orientation={color}
        movable={color}
        isInteractive={phase === 'asking' && ready && !inPlayback}
        lastMove={shown ? shown.lastMove : lastMove}
        onMove={handleMove}
        arrows={arrows}
        marks={marks}
        feedback={inPlayback ? null : feedback}
        errorKey={errorKey}
      />

      <div className="flex flex-col gap-8">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow">{eyebrow}</span>
            <Tag tone={position.class === 'blunder' ? 'bad' : 'warn'}>{meta.label}</Tag>
          </div>
          <p className="display mt-3 text-[30px] text-bone">
            {turnLabel} <span className="display-serif text-bone-dim">to move.</span>
          </p>
          <p className="mt-2 text-[13px] text-bone-faint">
            vs {position.opponent} · {new Date(position.date).toLocaleDateString()}
          </p>
        </div>

        {phase !== 'resolved' && (
          <div className="border-t border-ink-line pt-5" role="status" aria-live="polite">
            {phase === 'grading' ? (
              <p className="flex items-center gap-2 text-[14px] text-bone-dim">
                <Loader2 size={14} strokeWidth={1.75} className="animate-spin" /> Checking with the engine…
              </p>
            ) : !ready ? (
              <p className="text-[14px] text-bone-faint">Waiting for the engine to start…</p>
            ) : (
              <p className="text-[14px] leading-relaxed text-bone-dim">
                {notice ?? 'Find a move that keeps your position intact. Drag a piece or click to move.'}
              </p>
            )}
            {maxTries > 1 && (
              <p className="tnum mt-3 font-mono text-[12px] text-bone-faint">
                Try {Math.min(tries + 1, maxTries)} of {maxTries}
                {hint && ' · the highlighted piece is the one to move'}
              </p>
            )}
          </div>
        )}

        {phase === 'resolved' && (
          <>
            <TrainerResult position={position} grade={grade} success={success} verdict={verdict} />
            <PlaybackControls
              startFen={position.fen}
              steps={steps}
              index={playIndex}
              playing={playing}
              onPlayPause={togglePlayback}
              onStep={stepPlayback}
            />
            <div>
              <Button variant="primary" size="lg" trailing={<ArrowRight size={15} strokeWidth={1.75} />} onClick={onNext}>
                {nextLabel}
              </Button>
            </div>
            {resolvedExtra}
          </>
        )}
      </div>
    </div>
  );
}
