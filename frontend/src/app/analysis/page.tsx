'use client';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Copy, Check, FlipVertical2, Undo2 } from 'lucide-react';
import { Board, type Arrow } from '@/components/board/Board';
import { EvalBar } from '@/components/board/EvalBar';
import { GameMoveList } from '@/components/play/GameMoveList';
import { ChatPanel } from '@/components/chat/ChatPanel';
import { EngineLines } from '@/components/analysis/EngineLines';
import { EvalGraph } from '@/components/analysis/EvalGraph';
import { ReviewPanel } from '@/components/analysis/ReviewPanel';
import { lineKey, terminalScore } from '@/components/analysis/review';
import { useAnalysisLine } from '@/components/analysis/useAnalysisLine';
import { useGameReview } from '@/components/analysis/useGameReview';
import { useGameSource } from '@/components/analysis/useGameSource';
import { useLiveEngine } from '@/components/analysis/useLiveEngine';
import { Button, ButtonLink, Kbd, Page, PageHeader, Reveal, Segmented, Skeleton, Toggle } from '@/components/ui';
import { useBoardSize } from '@/hooks/useBoardSize';
import { useEngine } from '@/hooks/useEngine';
import { buildPgn, safeChess, type Color, type Score } from '@/lib/chess';

type Tab = 'analysis' | 'coach';
type Copied = 'fen' | 'pgn' | null;

const TABS = [
  { value: 'analysis', label: 'Analysis' },
  { value: 'coach', label: 'Coach' },
] as const;

const DEPTHS = [
  { value: '12', label: '12' },
  { value: '16', label: '16' },
  { value: '20', label: '20' },
  { value: '24', label: '24' },
] as const;

const ARROW_COLORS = ['rgb(var(--primary))', 'rgb(var(--info) / 0.55)', 'rgb(var(--info) / 0.35)'] as const;

function gameOverLabel(fen: string): string | null {
  const g = safeChess(fen);
  if (g.isCheckmate()) return 'Checkmate';
  if (g.isStalemate()) return 'Stalemate';
  if (g.isGameOver()) return 'Drawn position';
  return null;
}

function AnalysisView() {
  const params = useSearchParams();
  const source = useGameSource(params.get('game') ?? params.get('gameId'), params.get('fen'));
  const line = useAnalysisLine();
  const { state, fen } = line;
  const { load, goTo, play } = line;
  const engine = useEngine();
  const review = useGameReview(engine);

  const [orientation, setOrientation] = useState<Color>('white');
  const [tab, setTab] = useState<Tab>('analysis');
  const [liveOn, setLiveOn] = useState(true);
  const [depth, setDepth] = useState(16);
  const [copied, setCopied] = useState<Copied>(null);
  const [sizeRef, size] = useBoardSize<HTMLDivElement>({ min: 280, max: 680 });

  useEffect(() => {
    if (!source.game) return;
    load(source.game.startFen, source.game.plies);
    setOrientation(source.game.orientation);
  }, [source.game, load]);

  const live = useLiveEngine(engine, fen, liveOn && !review.running, depth);
  const key = lineKey(state.plies);
  const reviewCurrent = review.result !== null && review.result.key === key;
  const meta = source.game?.meta ?? null;
  const over = gameOverLabel(fen);

  const score: Score | null = live.lines[0] ?? (reviewCurrent ? review.result?.scores[state.cursor] ?? null : null) ?? terminalScore(fen);

  const arrows = useMemo<Arrow[]>(() => {
    if (!liveOn || review.running) return [];
    return live.lines.flatMap((l, i) => {
      const uci = l.pv[0];
      return uci ? [{ from: uci.slice(0, 2), to: uci.slice(2, 4), color: ARROW_COLORS[i] ?? ARROW_COLORS[2] }] : [];
    });
  }, [live.lines, liveOn, review.running]);

  const lastPly = state.cursor > 0 ? state.plies[state.cursor - 1] : null;
  const blackFirst = state.startFen.split(' ')[1] === 'b';
  const offset = blackFirst ? 1 : 0;
  const moves = useMemo(() => [...(blackFirst ? ['\u2026'] : []), ...state.plies.map((p) => p.san)], [blackFirst, state.plies]);
  const annotations = useMemo(
    () => (reviewCurrent && review.result ? [...(blackFirst ? [null] : []), ...review.result.classes] : undefined),
    [reviewCurrent, review.result, blackFirst],
  );
  const startMoveNumber = Number(state.startFen.split(' ')[5] ?? 1);
  const total = state.plies.length;

  const pgn = useCallback(
    () =>
      buildPgn(
        state.plies.map((p) => p.san),
        meta ? { White: meta.white, Black: meta.black, Result: meta.result } : {},
        state.startFen,
      ),
    [state.plies, state.startFen, meta],
  );

  const copy = async (kind: Exclude<Copied, null>, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const handlers: Record<string, () => void> = {
        ArrowLeft: () => goTo(state.cursor - 1),
        ArrowRight: () => goTo(state.cursor + 1),
        Home: () => goTo(0),
        End: () => goTo(total),
        f: () => setOrientation((o) => (o === 'white' ? 'black' : 'white')),
        F: () => setOrientation((o) => (o === 'white' ? 'black' : 'white')),
      };
      const run = handlers[e.key];
      if (!run) return;
      e.preventDefault();
      e.stopPropagation();
      run();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [goTo, state.cursor, total]);

  const nav = [
    { label: 'First move', icon: ChevronFirst, run: () => goTo(0), off: state.cursor === 0 },
    { label: 'Previous move', icon: ChevronLeft, run: () => goTo(state.cursor - 1), off: state.cursor === 0 },
    { label: 'Next move', icon: ChevronRight, run: () => goTo(state.cursor + 1), off: state.cursor === total },
    { label: 'Last move', icon: ChevronLast, run: () => goTo(total), off: state.cursor === total },
  ];

  const players = meta ? `${meta.white} vs ${meta.black}` : null;

  return (
    <Page width="wide">
      <PageHeader
        size="md"
        eyebrow={meta ? `Analysis \u2014 ${meta.result}` : 'Tools \u2014 Analysis'}
        title="Analysis"
        accent="board"
        description={players ? `${players}${meta?.opening ? ` \u00b7 ${meta.opening}` : ''}` : 'Move freely, branch from any position, and ask Stockfish what it thinks.'}
        aside={
          <div className="flex gap-2">
            <ButtonLink href="/import" size="sm">
              Import PGN
            </ButtonLink>
            <ButtonLink href="/tools/editor" size="sm">
              Board editor
            </ButtonLink>
          </div>
        }
      />
      {source.message && (
        <p role="alert" className="mb-8 border-y border-ink-line py-3 text-[13px] text-warn">
          {source.message}
        </p>
      )}
      <div className="grid items-start gap-12 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Reveal index={3} className="min-w-0">
          <div className="max-w-[706px]">
            <div className="flex items-start gap-3">
              <EvalBar score={score} orientation={orientation} height={size} />
              <div ref={sizeRef} className="aspect-square w-full max-w-[680px]">
                {source.status === 'loading' ? (
                  <Skeleton className="h-full w-full" />
                ) : (
                  <Board fen={fen} orientation={orientation} movable="both" lastMove={lastPly ? [lastPly.from, lastPly.to] : null} onMove={play} arrows={arrows} boardSize={size} />
                )}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-1 pl-[26px]" role="toolbar" aria-label="Board controls">
              {nav.map(({ label, icon: Icon, run, off }) => (
                <Button key={label} variant="ghost" size="sm" aria-label={label} title={label} onClick={run} disabled={off}>
                  <Icon size={18} strokeWidth={1.5} />
                </Button>
              ))}
              <Button variant="ghost" size="sm" aria-label="Flip board" title="Flip board (F)" onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>
                <FlipVertical2 size={16} strokeWidth={1.5} />
              </Button>
              {state.undo && (
                <Button variant="ghost" size="sm" icon={<Undo2 size={14} strokeWidth={1.75} />} onClick={line.undoBranch}>
                  Undo branch
                </Button>
              )}
              <span className="mx-auto" />
              <Button size="sm" icon={copied === 'fen' ? <Check size={14} strokeWidth={1.75} /> : <Copy size={14} strokeWidth={1.75} />} onClick={() => void copy('fen', fen)}>
                {copied === 'fen' ? 'Copied' : 'FEN'}
              </Button>
              <Button size="sm" icon={copied === 'pgn' ? <Check size={14} strokeWidth={1.75} /> : <Copy size={14} strokeWidth={1.75} />} onClick={() => void copy('pgn', pgn())}>
                {copied === 'pgn' ? 'Copied' : 'PGN'}
              </Button>
            </div>
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 pl-[26px] text-[12px] text-bone-faint">
              <span className="flex items-center gap-1.5"><Kbd>←</Kbd><Kbd>→</Kbd> step</span>
              <span className="flex items-center gap-1.5"><Kbd>Home</Kbd><Kbd>End</Kbd> jump</span>
              <span className="flex items-center gap-1.5"><Kbd>F</Kbd> flip</span>
            </p>
            {reviewCurrent && review.result && (
              <div className="mt-8 pl-[26px]">
                <span className="eyebrow mb-3 block">Evaluation</span>
                <EvalGraph scores={review.result.scores} cursor={state.cursor} onSelect={goTo} />
              </div>
            )}
          </div>
        </Reveal>

        <Reveal index={4} className="flex min-w-0 flex-col gap-8">
          <Segmented options={TABS} value={tab} onChange={setTab} label="Panel" />
          {tab === 'coach' ? (
            <ChatPanel fen={fen} className="h-[620px]" />
          ) : (
            <>
              <section aria-label="Engine">
                <div className="mb-3 flex items-baseline justify-between">
                  <span className="eyebrow" title="Runs locally in your browser via WebAssembly. No positions leave your device.">
                    {engine?.info
                      ? `${engine.info.name} · NNUE${engine.info.flavor === 'lite' ? ' lite' : ''} · ${engine.info.threads} thread${engine.info.threads > 1 ? 's' : ''}`
                      : 'Stockfish 17.1 · loading'}
                  </span>
                  <span className="tnum font-mono text-[12px] text-bone-faint">
                    {liveOn && live.depth > 0
                      ? `depth ${live.depth}/${depth}${live.lines[0]?.nps ? ` · ${(live.lines[0].nps / 1000).toFixed(0)}k n/s` : ''}`
                      : ''}
                  </span>
                </div>
                <EngineLines
                  fen={fen}
                  lines={live.lines}
                  enabled={liveOn && !review.running}
                  ready={engine !== null}
                  searching={live.searching}
                  gameOver={over}
                  onPlay={play}
                />
                <div className="mt-3">
                  <Toggle id="engine-on" label="Live engine" checked={liveOn} onChange={setLiveOn} />
                  <div className="flex items-center justify-between border-t border-ink-line pt-4">
                    <span className="eyebrow">Depth</span>
                    <Segmented size="sm" label="Search depth" options={DEPTHS} value={String(depth)} onChange={(v) => setDepth(Number(v))} />
                  </div>
                </div>
              </section>
              <section aria-label="Game review" className="border-t border-ink-line pt-6">
                <span className="eyebrow mb-4 block">Review</span>
                <ReviewPanel
                  canReview={total > 0}
                  running={review.running}
                  done={review.done}
                  total={review.total}
                  failed={review.failed}
                  result={review.result}
                  current={reviewCurrent}
                  engineReady={engine !== null}
                  onStart={() => review.start(state.startFen, state.plies)}
                  onCancel={review.cancel}
                />
              </section>
              <section aria-label="Moves" className="border-t border-ink-line pt-6">
                <span className="eyebrow mb-3 block">Moves</span>
                <div className="flex h-[280px] flex-col border-y border-ink-line">
                  <GameMoveList
                    moves={moves}
                    currentIndex={state.cursor - 1 + offset}
                    onClickMove={(i) => goTo(i - offset + 1)}
                    annotations={annotations}
                    startMoveNumber={startMoveNumber}
                    emptyText="Make a move on the board to begin."
                  />
                </div>
              </section>
            </>
          )}
        </Reveal>
      </div>
    </Page>
  );
}

export default function AnalysisPage() {
  return (
    <Suspense fallback={null}>
      <AnalysisView />
    </Suspense>
  );
}
