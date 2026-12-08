'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { FlipVertical2, Flag, Lightbulb, MessageSquare, RotateCcw, Undo2 } from 'lucide-react';
import { Board, type BoardFeedback, type SquareMark } from '@/components/board/Board';
import type { Arrow } from '@/components/board/BoardArrows';
import { EvalBar } from '@/components/board/EvalBar';
import { GameMoveList } from '@/components/play/GameMoveList';
import { Button, ButtonLink, Tag, Toggle } from '@/components/ui';
import { useBoardSize } from '@/hooks/useBoardSize';
import { useEngine } from '@/hooks/useEngine';
import { useGameClock, type ClockSide } from '@/hooks/useGameClock';
import { useSound, type SoundType } from '@/hooks/useSound';
import { useAuthStore } from '@/store/authStore';
import { useLibraryStore, type GameResult } from '@/store/libraryStore';
import { EngineAbortError, type Engine, type SearchResult } from '@/lib/engine/engine';
import { EASE_EXPO } from '@/lib/motion';
import {
  START_FEN,
  applyUci,
  buildPgn,
  opposite,
  parseUci,
  safeChess,
  turnOf,
  type Color,
  type MoveClass,
  type Score,
} from '@/lib/chess';
import { COACH_LEVELS, type GameSetup } from './config';
import { CoachCard, StrictAlert } from './CoachCard';
import { PlayerRow, StatusLine, type StatusKind } from './CoachParts';
import { GameResultCard, ResultPill, type ResultKind } from '@/components/play/GameResultCard';
import { isFlagged, isTerminal, reviewMove, summarize, type MoveReview, type PlyEntry } from './review';

const ANALYSIS = { depth: 13, movetime: 1800, skill: 20 } as const;
const MIN_THINK_MS = 450;

type EndReason = 'checkmate' | 'stalemate' | 'draw' | 'resigned' | 'timeout';
interface GameEnd {
  reason: EndReason;
  winner: Color | null;
}

const END_TITLE: Record<EndReason, string> = {
  checkmate: 'Checkmate',
  stalemate: 'Stalemate',
  draw: 'Draw',
  resigned: 'Resigned',
  timeout: 'Time out',
};

const FEEDBACK_KIND: Partial<Record<MoveClass, BoardFeedback['kind']>> = {
  best: 'best',
  excellent: 'correct',
  inaccuracy: 'inaccuracy',
  mistake: 'mistake',
  blunder: 'blunder',
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toEntry(fen: string, uci: string, color: Color): PlyEntry | null {
  const a = applyUci(fen, uci);
  return a ? { san: a.san, uci: a.uci, from: a.from, to: a.to, color, fenBefore: fen, fenAfter: a.fen } : null;
}

function soundFor(san: string): SoundType {
  if (san.includes('#')) return 'end';
  if (san.includes('+')) return 'check';
  if (san.includes('x')) return 'capture';
  if (san.startsWith('O')) return 'castle';
  if (san.includes('=')) return 'promote';
  return 'move';
}

function endOf(fen: string, lastMover: Color): GameEnd | null {
  const c = safeChess(fen);
  if (c.isCheckmate()) return { reason: 'checkmate', winner: lastMover };
  if (c.isStalemate()) return { reason: 'stalemate', winner: null };
  if (c.isDraw() || isTerminal(fen)) return { reason: 'draw', winner: null };
  return null;
}

function resultOf(end: GameEnd): GameResult {
  if (end.winner === 'white') return '1-0';
  if (end.winner === 'black') return '0-1';
  return '1/2-1/2';
}

interface CoachGameProps {
  setup: GameSetup;
  onRematch: () => void;
  onNewGame: () => void;
}

export function CoachGame({ setup, onRematch, onNewGame }: CoachGameProps) {
  const { bot, playerColor, tc, level } = setup;
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const addToLibrary = useLibraryStore((s) => s.add);
  const { play, muted, toggleMute } = useSound();
  const oppEngine = useEngine('fast'); // plays at a reduced Skill Level, small build is plenty
  const coachEngine = useEngine();

  const [history, setHistory] = useState<PlyEntry[]>([]);
  const [reviews, setReviews] = useState<Record<number, MoveReview>>({});
  const [end, setEnd] = useState<GameEnd | null>(null);
  const [resultOpen, setResultOpen] = useState(true);
  // A new game must open its summary again, even if the last one was dismissed.
  useEffect(() => {
    if (!end) setResultOpen(true);
  }, [end]);
  const [alert, setAlert] = useState<MoveReview | null>(null);
  const [hold, setHold] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [pendingReview, setPendingReview] = useState<number | null>(null);
  const [hint, setHint] = useState<{ fen: string; uci: string } | null>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const [viewIdx, setViewIdx] = useState<number | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [showEval, setShowEval] = useState(false);
  const [evalScore, setEvalScore] = useState<Score | null>(null);
  const [feedback, setFeedback] = useState<BoardFeedback | null>(null);
  const [engineError, setEngineError] = useState(false);
  const [coachFailed, setCoachFailed] = useState(false);
  const [gameId] = useState(() => `coach_${Date.now().toString(36)}`);

  const historyRef = useRef<PlyEntry[]>([]);
  const endRef = useRef<GameEnd | null>(null);
  const epochRef = useRef(0);
  const thinkingRef = useRef(false);
  const feedbackSeq = useRef(0);
  const coachRef = useRef<Engine | null>(null);
  coachRef.current = coachEngine;
  const cacheRef = useRef(new Map<string, Promise<SearchResult>>());
  const timeoutRef = useRef<(side: ClockSide) => void>(() => undefined);

  const clock = useGameClock(tc, (side) => timeoutRef.current(side));
  const { switchSide, stop: stopClock, pause: pauseClock, resume: resumeClock, start: startClock } = clock;

  const currentFen = history.length ? history[history.length - 1].fenAfter : START_FEN;
  const userToMove = turnOf(currentFen) === playerColor;
  const lastUserPly = useMemo(() => {
    for (let i = history.length - 1; i >= 0; i -= 1) if (history[i].color === playerColor) return i;
    return -1;
  }, [history, playerColor]);

  // ── Engine helpers ──────────────────────────────────────────────────────────
  const analyse = useCallback((fen: string): Promise<SearchResult> => {
    const engine = coachRef.current;
    if (!engine) return Promise.reject(new Error('The coach engine is still starting.'));
    const hit = cacheRef.current.get(fen);
    if (hit) return hit;
    const p = engine.search(fen, ANALYSIS);
    cacheRef.current.set(fen, p);
    p.catch(() => cacheRef.current.delete(fen));
    return p;
  }, []);

  const finish = useCallback(
    (result: GameEnd) => {
      if (endRef.current) return;
      endRef.current = result;
      setEnd(result);
      epochRef.current += 1;
      thinkingRef.current = false;
      setThinking(false);
      setHold(false);
      setAlert(null);
      stopClock();
      oppEngine?.stop();
      play('end');
    },
    [oppEngine, play, stopClock],
  );
  timeoutRef.current = (side) => finish({ reason: 'timeout', winner: opposite(side) });

  const pushPly = useCallback(
    (entry: PlyEntry): number => {
      const next = [...historyRef.current, entry];
      historyRef.current = next;
      setHistory(next);
      setHint(null);
      setViewIdx(null);
      const over = endOf(entry.fenAfter, entry.color);
      if (over) finish(over);
      else {
        play(soundFor(entry.san));
        switchSide(entry.color);
      }
      return next.length - 1;
    },
    [finish, play, switchSide],
  );

  // ── Opponent ────────────────────────────────────────────────────────────────
  const runOpponent = useCallback(
    async (engine: Engine, fen: string, epoch: number) => {
      try {
        const [res] = await Promise.all([
          engine.search(fen, { skill: bot.skillLevel, depth: bot.depth, movetime: Math.min(3500, 500 + bot.depth * 120) }),
          sleep(MIN_THINK_MS + Math.random() * 450),
        ]);
        if (epoch !== epochRef.current) return;
        thinkingRef.current = false;
        setThinking(false);
        const entry = res.bestMove ? toEntry(fen, res.bestMove, opposite(playerColor)) : null;
        if (!entry) {
          setEngineError(true);
          return;
        }
        pushPly(entry);
      } catch (e) {
        if (epoch !== epochRef.current) return;
        thinkingRef.current = false;
        setThinking(false);
        if (!(e instanceof EngineAbortError)) setEngineError(true);
      }
    },
    [bot.depth, bot.skillLevel, playerColor, pushPly],
  );

  useEffect(() => {
    if (!oppEngine || end || hold || engineError || thinking || thinkingRef.current) return;
    if (userToMove) return;
    thinkingRef.current = true;
    setThinking(true);
    void runOpponent(oppEngine, currentFen, epochRef.current);
  }, [oppEngine, end, hold, engineError, thinking, userToMove, currentFen, runOpponent]);

  useEffect(
    () => () => {
      epochRef.current += 1;
    },
    [],
  );

  // Keeps the live evaluation and the "before" analysis of the next user move warm.
  useEffect(() => {
    if (!coachEngine || end || !userToMove) return;
    let live = true;
    analyse(currentFen)
      .then((r) => {
        if (live) setEvalScore(r.score);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [coachEngine, end, userToMove, currentFen, analyse]);

  // ── User move + coaching ────────────────────────────────────────────────────
  const runReview = useCallback(
    async (entry: PlyEntry, ply: number) => {
      const current = () => historyRef.current[ply]?.fenAfter === entry.fenAfter;
      try {
        const before = await analyse(entry.fenBefore);
        const after = isTerminal(entry.fenAfter) ? null : await analyse(entry.fenAfter);
        if (!current()) return;
        const review = reviewMove(entry, ply, before, after);
        setReviews((r) => ({ ...r, [ply]: review }));
        if (historyRef.current.length - 1 === ply) setEvalScore(review.after);
        const kind = FEEDBACK_KIND[review.cls];
        if (kind && level !== 'quiet') {
          feedbackSeq.current += 1;
          setFeedback({ key: feedbackSeq.current, square: entry.to, kind });
        }
        setPendingReview(null);
        if (level === 'strict' && !endRef.current) {
          if (isFlagged(review.cls)) {
            setAlert(review);
            pauseClock();
          } else setHold(false);
        }
      } catch (e) {
        if (!current() || e instanceof EngineAbortError) return;
        setCoachFailed(true);
        setPendingReview(null);
        setHold(false);
      }
    },
    [analyse, level, pauseClock],
  );

  const onUserMove = useCallback(
    (uci: string) => {
      const fen = historyRef.current.length ? historyRef.current[historyRef.current.length - 1].fenAfter : START_FEN;
      if (endRef.current || thinkingRef.current || turnOf(fen) !== playerColor) return;
      const entry = toEntry(fen, uci, playerColor);
      if (!entry) return;
      setCoachFailed(false);
      setFeedback(null);
      const ply = pushPly(entry);
      if (endRef.current) {
        void runReview(entry, ply);
        return;
      }
      if (level === 'strict') setHold(true);
      setPendingReview(ply);
      void runReview(entry, ply);
    },
    [level, playerColor, pushPly, runReview],
  );

  const takeBack = useCallback(() => {
    const h = historyRef.current;
    let u = -1;
    for (let i = h.length - 1; i >= 0; i -= 1) {
      if (h[i].color === playerColor) {
        u = i;
        break;
      }
    }
    if (u < 0 || endRef.current) return;
    epochRef.current += 1;
    oppEngine?.stop();
    thinkingRef.current = false;
    setThinking(false);
    const next = h.slice(0, u);
    historyRef.current = next;
    setHistory(next);
    setReviews((r) => Object.fromEntries(Object.entries(r).filter(([k]) => Number(k) < u)));
    setAlert(null);
    setHold(false);
    setPendingReview(null);
    setHint(null);
    setViewIdx(null);
    setFeedback(null);
    setEngineError(false);
    setCoachFailed(false);
    resumeClock();
    if (next.length > 0) startClock(playerColor);
  }, [oppEngine, playerColor, resumeClock, startClock]);

  const playOn = useCallback(() => {
    setAlert(null);
    setHold(false);
    resumeClock();
  }, [resumeClock]);

  const showHint = useCallback(() => {
    if (!userToMove || end) return;
    setHintBusy(true);
    analyse(currentFen)
      .then((r) => {
        if (r.bestMove) setHint({ fen: currentFen, uci: r.bestMove });
      })
      .catch(() => setCoachFailed(true))
      .finally(() => setHintBusy(false));
  }, [analyse, currentFen, end, userToMove]);

  const resign = useCallback(() => finish({ reason: 'resigned', winner: opposite(playerColor) }), [finish, playerColor]);

  const reviewInAnalysis = useCallback(() => {
    if (!end) return;
    const you = user?.username ?? 'You';
    const white = playerColor === 'white' ? you : bot.name;
    const black = playerColor === 'white' ? bot.name : you;
    const result = resultOf(end);
    const game = addToLibrary({
      id: gameId,
      pgn: buildPgn(
        history.map((h) => h.san),
        { White: white, Black: black, Result: result, Event: `DeepChess Coach vs ${bot.name}` },
      ),
      white,
      black,
      result,
      playerColor,
      source: 'coach',
      opening: null,
    });
    router.push(`/analysis?game=${game.id}`);
  }, [addToLibrary, bot.name, end, gameId, history, playerColor, router, user]);

  // ── View state ──────────────────────────────────────────────────────────────
  const viewing = viewIdx !== null;
  const displayFen = viewing ? history[viewIdx]?.fenAfter ?? currentFen : currentFen;
  const shownPly = viewing ? history[viewIdx] : history[history.length - 1];
  const lastMove = shownPly ? ([shownPly.from, shownPly.to] as const) : null;
  const orientation: Color = flipped ? opposite(playerColor) : playerColor;
  const topColor = opposite(orientation);
  const live = !viewing;

  const focusPly = viewing ? (history[viewIdx]?.color === playerColor ? viewIdx : null) : lastUserPly >= 0 ? lastUserPly : null;
  const focusReview = focusPly !== null ? reviews[focusPly] : undefined;
  const canTakeBack = !end && lastUserPly >= 0;
  const interactive = !end && !thinking && !hold && !alert && live && userToMove;

  const annotations = useMemo(() => history.map((_, i) => reviews[i]?.cls ?? null), [history, reviews]);
  const summary = useMemo(() => summarize(history.map((_, i) => reviews[i])), [history, reviews]);

  const outcome: { title: string } | null = end ? { title: END_TITLE[end.reason] } : null;
  const result: ResultKind | null = end ? (end.winner === null ? 'draw' : end.winner === playerColor ? 'win' : 'loss') : null;

  const arrows = useMemo<Arrow[]>(() => {
    if (!hint || hint.fen !== displayFen || !live) return [];
    const { from, to } = parseUci(hint.uci);
    return [{ from, to, color: 'rgb(var(--primary) / 0.85)' }];
  }, [hint, displayFen, live]);
  const marks = useMemo<SquareMark[]>(() => {
    const out: SquareMark[] = [];
    if (arrows.length && hint) out.push({ square: parseUci(hint.uci).from, tone: 'primary' });
    if (alert && live) out.push({ square: alert.to, tone: 'bad' });
    return out;
  }, [arrows, hint, alert, live]);

  const inCheck = safeChess(displayFen).isCheck();
  let status: { kind: StatusKind; text: string };
  if (outcome) status = { kind: 'over', text: outcome.title };
  else if (alert) status = { kind: 'warning', text: 'Coach warning' };
  else if (viewing) status = { kind: 'viewing', text: `Viewing move ${Math.floor(viewIdx / 2) + 1}` };
  else if (thinking) status = { kind: 'thinking', text: `${bot.name} is thinking` };
  else if (hold) status = { kind: 'reviewing', text: 'Coach is checking your move' };
  else if (userToMove) status = { kind: 'your-turn', text: inCheck ? 'Check, your move' : 'Your move' };
  else status = { kind: 'starting', text: 'Starting the engine' };

  const [stageRef, boardSize] = useBoardSize<HTMLElement>({
    reservedX: 64 + (showEval ? 26 : 0),
    reservedY: 48 * 2 + 32 + 8,
  });

  const onListKeys = (e: KeyboardEvent<HTMLElement>) => {
    const n = history.length;
    if (n === 0) return;
    const at = viewIdx ?? n - 1;
    let to: number | null = null;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = Math.max(0, at - 1);
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = Math.min(n - 1, at + 1);
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = n - 1;
    if (to === null) return;
    e.preventDefault();
    setViewIdx(to === n - 1 ? null : to);
  };

  const levelMeta = COACH_LEVELS.find((l) => l.value === level);
  const userName = user?.username ?? 'You';
  const rowFor = (color: Color) =>
    color === playerColor ? (
      <PlayerRow
        name={userName}
        color={color}
        secs={clock.times[color]}
        clockActive={!end && !clock.paused && clock.active === color}
        unlimited={clock.unlimited}
      />
    ) : (
      <PlayerRow
        name={bot.name}
        meta={String(bot.rating)}
        color={color}
        accent={bot.color}
        secs={clock.times[color]}
        clockActive={!end && !clock.paused && clock.active === color}
        unlimited={clock.unlimited}
      />
    );

  return (
    <div className="flex h-screen flex-1 overflow-hidden">
      {/* Moves */}
      <aside className="flex w-52 shrink-0 flex-col border-r border-ink-line" onKeyDown={onListKeys}>
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-ink-line px-4">
          <span className="eyebrow">Moves</span>
          <span className="tnum font-mono text-[12px] text-bone-faint">{history.length}</span>
        </div>
        <GameMoveList
          moves={history.map((h) => h.san)}
          currentIndex={viewIdx ?? history.length - 1}
          onClickMove={(i) => setViewIdx(i === history.length - 1 ? null : i)}
          annotations={annotations}
          emptyText="The first move is yours to make."
        />
        <AnimatePresence>
          {viewing && (
            <motion.div
              className="shrink-0 border-t border-ink-line p-3"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.4, ease: EASE_EXPO }}
            >
              <Button size="sm" className="w-full" onClick={() => setViewIdx(null)}>
                Back to live
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </aside>

      {/* Board */}
      <main ref={stageRef} className="flex min-w-0 flex-1 items-center justify-center overflow-hidden px-8 py-4">
        <div className="flex items-end gap-3">
          {showEval && <EvalBar score={evalScore} orientation={orientation} height={boardSize} />}
          <div className="flex flex-col" style={{ width: boardSize }}>
            {rowFor(topColor)}
            <StatusLine kind={status.kind} text={status.text} moveNumber={Math.floor(history.length / 2) + 1} />
            <div className="relative" style={{ width: boardSize, height: boardSize }}>
              <Board
                fen={displayFen}
                orientation={orientation}
                movable={playerColor}
                lastMove={lastMove}
                isInteractive={interactive}
                onMove={onUserMove}
                boardSize={boardSize}
                arrows={arrows}
                marks={marks}
                feedback={live ? feedback : null}
                promotionPicker
              />
              {end && result && (
                resultOpen ? (
                  <GameResultCard
                    result={result}
                    reason={end.reason}
                    you={{ name: user?.username ?? 'You', color: playerColor }}
                    opponent={{ name: bot.name, color: opposite(playerColor), rating: bot.rating, accent: bot.color }}
                    moves={Math.ceil(history.length / 2)}
                    accuracy={summary.moves > 0 ? summary.accuracy : null}
                    extras={
                      summary.moves > 0
                        ? [
                            { label: 'Best streak', value: String(summary.bestStreak) },
                            { label: 'Mistakes', value: String(summary.mistakes), tone: summary.mistakes > 0 ? 'bad' : 'default' },
                            { label: 'Blunders', value: String(summary.blunders), tone: summary.blunders > 0 ? 'bad' : 'default' },
                          ]
                        : []
                    }
                    onReview={reviewInAnalysis}
                    onRematch={onRematch}
                    onNewGame={onNewGame}
                    onClose={() => setResultOpen(false)}
                  />
                ) : (
                  <ResultPill result={result} reason={end.reason} opponent={bot.name} onOpen={() => setResultOpen(true)} />
                )
              )}
            </div>
            <div className="mt-1">{rowFor(orientation)}</div>
          </div>
        </div>
      </main>

      {/* Coach */}
      <aside className="flex w-[340px] shrink-0 flex-col border-l border-ink-line">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-ink-line px-6">
          <span className="eyebrow">Coach</span>
          <Tag tone="primary">{levelMeta?.label ?? level}</Tag>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
          <AnimatePresence mode="wait" initial={false}>
            {alert ? (
              <StrictAlert key={`alert-${alert.ply}`} review={alert} onTakeBack={takeBack} onPlayOn={playOn} />
            ) : level !== 'quiet' && focusReview ? (
              <CoachCard key={`review-${focusReview.ply}`} review={focusReview} />
            ) : (
              <motion.div
                key="idle"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease: EASE_EXPO }}
              >
                <CoachIdle
                  level={level}
                  blurb={levelMeta?.blurb ?? ''}
                  reading={pendingReview !== null && live}
                  failed={coachFailed}
                  engineError={engineError}
                  coachReady={coachEngine !== null}
                  onRetry={() => setEngineError(false)}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="grid shrink-0 grid-cols-3 gap-2 border-t border-ink-line p-4">
          <Button size="sm" icon={<Lightbulb size={14} strokeWidth={1.5} />} loading={hintBusy} disabled={!interactive} onClick={showHint}>
            Hint
          </Button>
          <Button size="sm" icon={<Undo2 size={14} strokeWidth={1.5} />} disabled={!canTakeBack} onClick={takeBack}>
            Take back
          </Button>
          <Button size="sm" icon={<FlipVertical2 size={14} strokeWidth={1.5} />} onClick={() => setFlipped((f) => !f)}>
            Flip
          </Button>
        </div>
        <div className="shrink-0 px-6">
          <Toggle id="coach-eval" label="Live evaluation" checked={showEval} onChange={setShowEval} />
          <Toggle id="coach-sound" label="Sound" checked={!muted} onChange={toggleMute} />
        </div>
        <div className="mt-auto flex shrink-0 flex-wrap gap-2 border-t border-ink-line p-4">
          <Button size="sm" variant="danger" icon={<Flag size={14} strokeWidth={1.5} />} disabled={!!end} onClick={resign}>
            Resign
          </Button>
          <Button size="sm" icon={<RotateCcw size={14} strokeWidth={1.5} />} onClick={onNewGame}>
            New game
          </Button>
          <ButtonLink href="/supercoach/chat" size="sm" variant="ghost" icon={<MessageSquare size={14} strokeWidth={1.5} />}>
            Ask coach
          </ButtonLink>
        </div>
      </aside>
    </div>
  );
}

interface CoachIdleProps {
  level: GameSetup['level'];
  blurb: string;
  reading: boolean;
  failed: boolean;
  engineError: boolean;
  coachReady: boolean;
  onRetry: () => void;
}

function CoachIdle({ level, blurb, reading, failed, engineError, coachReady, onRetry }: CoachIdleProps) {
  if (engineError) {
    return (
      <div role="alert">
        <p className="display-serif text-[24px] leading-tight text-bone-dim">The opponent engine stopped responding.</p>
        <p className="mt-3 text-[14px] leading-relaxed text-bone-faint">Your position is safe. Try again, or start a new game.</p>
        <Button className="mt-5" size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }
  if (reading && level !== 'quiet') {
    return (
      <div role="status">
        <span className="eyebrow">Reading the position</span>
        <div className="mt-4 flex items-center gap-[3px]" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className="thinking-dot inline-block h-[4px] w-[4px] bg-primary" style={{ animationDelay: `${i * 0.16}s` }} />
          ))}
        </div>
      </div>
    );
  }
  if (failed) {
    return (
      <div role="status">
        <p className="display-serif text-[24px] leading-tight text-bone-dim">The coach could not read that one.</p>
        <p className="mt-3 text-[14px] leading-relaxed text-bone-faint">
          The analysis engine was not ready. Keep playing and the next move will be reviewed.
        </p>
      </div>
    );
  }
  return (
    <div>
      <p className="display-serif text-[28px] leading-tight text-bone-dim">
        {level === 'quiet' ? 'Playing quietly.' : coachReady ? 'Make your move.' : 'Warming up.'}
      </p>
      <p className="mt-4 text-[14px] leading-relaxed text-bone-faint">{blurb}</p>
    </div>
  );
}
