'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { BoardFeedback } from '@/components/board/Board';
import type { Arrow } from '@/components/board/BoardArrows';
import { ResponsiveBoard } from '@/components/board/ResponsiveBoard';
import { GameMoveList } from '@/components/play/GameMoveList';
import { Button, ButtonLink, Meter, Segmented, Tag, type SegmentedOption } from '@/components/ui';
import { useSound } from '@/hooks/useSound';
import { parseUci } from '@/lib/chess';
import { EASE_EXPO } from '@/lib/motion';
import { OPENING_BY_ID, bookUci, isUserPly, lineFens, splitLineKey } from '@/lib/openings';
import { MASTERED_STREAK, pickLine, useOpeningStore, type LineProgress } from '@/store/openingStore';

export type DrillMode = 'learn' | 'drill';

const MODE_OPTIONS: SegmentedOption<DrillMode>[] = [
  { value: 'learn', label: 'Learn' },
  { value: 'drill', label: 'Drill' },
];

const OPPONENT_DELAY_MS = 480;
const FIRST_MOVE_DELAY_MS = 650;

interface LineStatus {
  label: string;
  tone: 'default' | 'primary' | 'good' | 'warn';
}

function lineStatus(p: LineProgress | undefined, now: number): LineStatus {
  if (!p) return { label: 'New', tone: 'default' };
  if (p.streak >= MASTERED_STREAK) return { label: 'Mastered', tone: 'good' };
  if (p.dueAt <= now) return { label: 'Due', tone: 'warn' };
  return { label: 'Learning', tone: 'primary' };
}

function dueText(p: LineProgress | undefined, now: number): string {
  if (!p) return 'now';
  const ms = p.dueAt - now;
  if (ms <= 0) return 'now';
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `in ${Math.max(1, minutes)} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return `in ${hours} h`;
  return `in ${Math.round(hours / 24)} days`;
}

interface OpeningDrillProps {
  /** Line keys the session may pick from. */
  pool: readonly string[];
  /** Fixed mode for mixed review; otherwise the user switches between Learn and Drill. */
  mode: DrillMode;
  onModeChange?: (mode: DrillMode) => void;
  /** Shown above the board, e.g. "Mixed review". */
  heading: string;
  backHref: string;
}

export function OpeningDrill({ pool, mode, onModeChange, heading, backHref }: OpeningDrillProps) {
  const progress = useOpeningStore((s) => s.progress);
  const record = useOpeningStore((s) => s.record);
  const { play } = useSound();

  const [key, setKey] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [errorKey, setErrorKey] = useState(0);
  const [correction, setCorrection] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<BoardFeedback | null>(null);
  const [done, setDone] = useState(false);
  const feedbackSeq = useRef(0);
  const recordedRun = useRef<string | null>(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const start = useCallback((next: string | null) => {
    setKey(next);
    setRun((r) => r + 1);
    setCursor(0);
    setMistakes(0);
    setCorrection(null);
    setFeedback(null);
    setDone(false);
  }, []);

  const poolRef = useRef(pool);
  poolRef.current = pool;
  const poolSignature = pool.join('|');
  useEffect(() => {
    start(pickLine(poolRef.current, progressRef.current));
  }, [poolSignature, start]);

  const parts = key ? splitLineKey(key) : null;
  const opening = parts ? OPENING_BY_ID[parts.openingId] : undefined;
  const line = opening && parts ? opening.lines[parts.lineIndex] : undefined;
  const fens = useMemo(() => (line ? lineFens(line.moves) : []), [line]);
  const side = opening?.side ?? 'white';
  const total = line?.moves.length ?? 0;
  const fen = fens[Math.min(cursor, fens.length - 1)] ?? fens[0];
  const userTurn = line !== undefined && !done && cursor < total && isUserPly(side, cursor);
  const expected = line && userTurn ? bookUci(fen, line.moves[cursor]) : null;
  const now = Date.now();

  // The trainer plays the opponent's book moves.
  useEffect(() => {
    if (!line || done || cursor >= total || isUserPly(side, cursor)) return;
    const t = setTimeout(() => {
      setCursor((c) => c + 1);
      play('move');
    }, cursor === 0 ? FIRST_MOVE_DELAY_MS : OPPONENT_DELAY_MS);
    return () => clearTimeout(t);
  }, [line, done, cursor, total, side, play]);

  // Finishing a line schedules its next review.
  useEffect(() => {
    if (!key || !line || cursor < total || total === 0) return;
    const id = `${key}#${run}`;
    if (recordedRun.current === id) return;
    recordedRun.current = id;
    record(key, mistakes === 0);
    setDone(true);
    play('end');
  }, [key, line, cursor, total, run, mistakes, record, play]);

  const onMove = useCallback(
    (uci: string) => {
      if (!userTurn || !expected) return;
      const { to } = parseUci(uci);
      feedbackSeq.current += 1;
      if (uci === expected) {
        setFeedback({ key: feedbackSeq.current, square: to, kind: 'correct' });
        setCorrection(null);
        setCursor((c) => c + 1);
        play('move');
      } else {
        setFeedback({ key: feedbackSeq.current, square: to, kind: 'wrong' });
        setCorrection(expected);
        setMistakes((m) => m + 1);
        setErrorKey((k) => k + 1);
      }
    },
    [userTurn, expected, play],
  );

  const arrows = useMemo<Arrow[]>(() => {
    if (correction) {
      const { from, to } = parseUci(correction);
      return [{ from, to, color: 'rgb(var(--primary) / 0.9)' }];
    }
    if (mode === 'learn' && expected) {
      const { from, to } = parseUci(expected);
      return [{ from, to, color: 'rgb(var(--primary) / 0.35)' }];
    }
    return [];
  }, [correction, mode, expected]);

  const lastMove = useMemo(() => {
    if (cursor === 0 || !line) return null;
    const prev = fens[cursor - 1];
    const uci = prev ? bookUci(prev, line.moves[cursor - 1]) : null;
    if (!uci) return null;
    const { from, to } = parseUci(uci);
    return [from, to] as const;
  }, [cursor, fens, line]);

  if (!opening || !line || !key) {
    return null;
  }

  const sans = line.moves.slice(0, cursor);
  const userPlies = line.moves.filter((_, i) => isUserPly(side, i)).length;
  const userDone = line.moves.slice(0, cursor).filter((_, i) => isUserPly(side, i)).length;
  const p = progress[key];
  const next = () => start(pickLine(pool, progress, Date.now(), key));

  return (
    <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="mx-auto w-full max-w-[640px]">
        <div className="relative">
          <ResponsiveBoard
            fen={fen}
            orientation={side}
            movable={side}
            isInteractive={userTurn}
            lastMove={lastMove}
            onMove={onMove}
            arrows={arrows}
            feedback={feedback}
            errorKey={errorKey}
            max={640}
          />
          <AnimatePresence>
            {done && (
              <motion.div
                className="absolute inset-0 z-40 flex items-end bg-ink/70 p-6 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease: EASE_EXPO }}
              >
                <motion.div
                  role="status"
                  className="surface w-full p-6"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, ease: EASE_EXPO, delay: 0.15 }}
                >
                  <span className="eyebrow">Line complete</span>
                  <p className="display mt-3 text-[34px] text-bone">
                    {mistakes === 0 ? 'Clean run.' : `${mistakes} slip${mistakes === 1 ? '' : 's'}.`}{' '}
                    <span className="display-serif text-bone-dim">
                      {mistakes === 0 ? 'See you again' : 'Back sooner'} {dueText(p, now)}.
                    </span>
                  </p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Button variant="primary" onClick={next}>
                      Next line
                    </Button>
                    <Button onClick={() => start(key)}>Repeat line</Button>
                    <ButtonLink href={backHref} variant="ghost">
                      Back
                    </ButtonLink>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <aside className="flex min-w-0 flex-col gap-8">
        <div>
          <div className="flex items-center justify-between gap-4">
            <span className="eyebrow">{heading}</span>
            <Tag>{opening.eco}</Tag>
          </div>
          <h2 className="display mt-4 text-[34px] text-bone">{opening.name}</h2>
          <p className="display-serif mt-1 text-[22px] text-primary">{line.name}</p>
          <p className="mt-4 text-[14px] leading-relaxed text-bone-dim">{opening.idea}</p>
        </div>

        {onModeChange && (
          <div className="flex items-center justify-between gap-4 border-t border-ink-line pt-5">
            <span className="eyebrow">Mode</span>
            <Segmented options={MODE_OPTIONS} value={mode} onChange={onModeChange} label="Training mode" size="sm" />
          </div>
        )}

        <div className="border-t border-ink-line pt-5" role="status" aria-live="polite">
          <div className="flex items-baseline justify-between">
            <span className="eyebrow">Your moves</span>
            <span className="tnum font-mono text-[13px] text-bone-dim">
              {userDone}/{userPlies}
            </span>
          </div>
          <Meter value={userPlies ? userDone / userPlies : 0} className="mt-3" label="Line progress" />
          <p className="mt-4 min-h-[22px] text-[14px] text-bone-dim">
            {done
              ? 'Line finished.'
              : correction
                ? 'Not the book move. The arrow shows it. Play it to continue.'
                : userTurn
                  ? mode === 'learn'
                    ? 'Your move. The faint arrow marks the book move.'
                    : 'Your move. Play it from memory.'
                  : 'Waiting for the opponent.'}
          </p>
          <p className="tnum mt-2 font-mono text-[12px] text-bone-faint">
            {mistakes} wrong this run · {p?.attempts ?? 0} runs · streak {p?.streak ?? 0}
          </p>
        </div>

        <div className="flex h-56 flex-col border-y border-ink-line">
          <GameMoveList moves={sans} emptyText={side === 'white' ? 'Play the first move.' : 'White is about to move.'} />
        </div>

        {opening.lines.length > 1 && (
          <div>
            <span className="eyebrow">Lines in this opening</span>
            <ul className="mt-3">
              {opening.lines.map((l, i) => {
                const k = `${opening.id}:${i}`;
                const st = lineStatus(progress[k], now);
                const active = k === key;
                return (
                  <li key={k} className="border-t border-ink-line last:border-b">
                    <button
                      type="button"
                      onClick={() => start(k)}
                      aria-current={active ? 'true' : undefined}
                      className={`flex w-full items-center justify-between gap-3 py-3 text-left text-[14px] transition-colors duration-400 ease-expo ${
                        active ? 'text-bone' : 'text-bone-dim hover:text-bone'
                      }`}
                    >
                      <span className="truncate">{l.name}</span>
                      <Tag tone={st.tone}>{st.label}</Tag>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}

