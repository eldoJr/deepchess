'use client';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ResponsiveBoard } from '@/components/board/ResponsiveBoard';
import type { Arrow } from '@/components/board/Board';
import { Button, Field, Input, Page, PageHeader, Range, Reveal, Segmented, Skeleton } from '@/components/ui';
import { useEngine } from '@/hooks/useEngine';
import { formatLine, formatScore, isValidFen, pvToSan, safeChess, START_FEN, turnOf, uciToSan } from '@/lib/chess';
import { EngineAbortError, type EngineLine } from '@/lib/engine/engine';

const PV_OPTIONS = [
  { value: '1', label: '1 line' },
  { value: '2', label: '2 lines' },
  { value: '3', label: '3 lines' },
] as const;

const SAMPLE = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
const ARROW_COLORS = ['rgb(var(--primary))', 'rgb(var(--info) / 0.55)', 'rgb(var(--info) / 0.35)'] as const;

function NextMoveView() {
  const params = useSearchParams();
  const engine = useEngine();
  const [text, setText] = useState(params.get('fen') ?? START_FEN);
  const [depth, setDepth] = useState(16);
  const [multipv, setMultipv] = useState(1);
  const [lines, setLines] = useState<EngineLine[]>([]);
  const [searching, setSearching] = useState(false);
  const [reached, setReached] = useState(0);

  const fen = text.trim().replace(/\s+/g, ' ');
  const valid = isValidFen(fen);
  const over = valid && safeChess(fen).isGameOver();
  const [shown, setShown] = useState(START_FEN);

  useEffect(() => {
    if (valid) setShown(fen);
  }, [valid, fen]);

  useEffect(() => {
    if (!engine || !valid || over) {
      setLines([]);
      setSearching(false);
      return;
    }
    let current = true;
    setLines([]);
    setReached(0);
    const timer = window.setTimeout(() => {
      setSearching(true);
      engine
        .search(fen, {
          depth,
          multipv,
          onUpdate: (l) => {
            if (!current) return;
            setLines(l);
            setReached(l[0]?.depth ?? 0);
          },
        })
        .then((r) => {
          if (!current) return;
          setLines(r.lines);
          setReached(r.depth);
          setSearching(false);
        })
        .catch((e: unknown) => {
          if (!(e instanceof EngineAbortError)) throw e;
        });
    }, 250);
    return () => {
      current = false;
      window.clearTimeout(timer);
      engine.stop();
    };
  }, [engine, fen, valid, over, depth, multipv]);

  const best = lines[0];
  const bestSan = best?.pv[0] ? uciToSan(shown, best.pv[0]) : null;
  const arrows = useMemo<Arrow[]>(
    () => lines.flatMap((l, i) => (l.pv[0] ? [{ from: l.pv[0].slice(0, 2), to: l.pv[0].slice(2, 4), color: ARROW_COLORS[i] ?? ARROW_COLORS[2] }] : [])),
    [lines],
  );
  const error = text.trim() && !valid ? 'That is not a legal FEN. Check the piece placement, side to move and castling fields.' : null;

  return (
    <Page width="wide">
      <PageHeader eyebrow="Tools — Engine" title="Next" accent="move." description="Paste any position. Stockfish runs in your browser and streams its best lines as it thinks." />
      <div className="grid items-start gap-16 xl:grid-cols-[minmax(0,620px)_minmax(0,1fr)]">
        <Reveal index={3}>
          <ResponsiveBoard fen={shown} orientation={turnOf(shown) === 'black' ? 'black' : 'white'} movable="none" isInteractive={false} arrows={arrows} max={620} />
        </Reveal>
        <Reveal index={4} className="flex min-w-0 flex-col gap-10">
          <Field label="FEN" htmlFor="nm-fen" error={error} hint="Paste a position or load an example.">
            <Input
              id="nm-fen"
              name="fen"
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              aria-invalid={error ? true : undefined}
              className="font-mono text-[12.5px]"
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setText(START_FEN)}>
              Start position
            </Button>
            <Button size="sm" onClick={() => setText(SAMPLE)}>
              Example
            </Button>
          </div>

          <div className="grid gap-8 sm:grid-cols-2">
            <div className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between">
                <label htmlFor="nm-depth" className="eyebrow">
                  Depth
                </label>
                <span className="tnum font-mono text-[13px] text-bone">{depth}</span>
              </div>
              <Range id="nm-depth" label="Search depth" value={depth} min={8} max={24} onChange={setDepth} />
            </div>
            <div className="flex flex-col gap-3">
              <span className="eyebrow">Lines</span>
              <Segmented options={PV_OPTIONS} value={String(multipv)} onChange={(v) => setMultipv(Number(v))} label="Number of lines" />
            </div>
          </div>

          <section aria-live="polite" className="border-t border-ink-line pt-8">
            <div className="flex items-baseline justify-between">
              <span className="eyebrow">Best move</span>
              <span className="tnum font-mono text-[12px] text-bone-faint">
                {searching ? `depth ${reached}/${depth}` : lines.length > 0 ? `depth ${reached}` : ''}
              </span>
            </div>
            {!valid ? (
              <p className="display-serif mt-4 text-[28px] text-bone-dim">Waiting for a legal position.</p>
            ) : over ? (
              <p className="display-serif mt-4 text-[28px] text-bone-dim">The game is over here. No move to suggest.</p>
            ) : !engine || (searching && !best) ? (
              <div className="mt-4 flex items-end gap-8" role="status" aria-label="Engine is thinking">
                <Skeleton className="h-[88px] w-56" />
                <Skeleton className="h-10 w-24" />
              </div>
            ) : bestSan && best ? (
              <div className="mt-2 flex flex-wrap items-end gap-x-10">
                <span className="display tnum text-[clamp(64px,7vw,112px)] text-bone">{bestSan}</span>
                <span className="tnum pb-3 font-mono text-[28px] text-primary">{formatScore(best)}</span>
              </div>
            ) : null}
            {lines.length > 0 && (
              <ol className="mt-6">
                {lines.map((l, i) => (
                  <li key={l.rank} className="flex items-baseline gap-5 border-t border-ink-line py-3">
                    <span className={`tnum w-16 shrink-0 font-mono text-[15px] ${i === 0 ? 'text-primary' : 'text-bone-dim'}`}>{formatScore(l)}</span>
                    <span className="min-w-0 flex-1 font-mono text-[13px] leading-relaxed text-bone-dim">{formatLine(shown, pvToSan(shown, l.pv, 10))}</span>
                  </li>
                ))}
                <li className="border-t border-ink-line" aria-hidden="true" />
              </ol>
            )}
          </section>
        </Reveal>
      </div>
    </Page>
  );
}

export default function NextMovePage() {
  return (
    <Suspense fallback={null}>
      <NextMoveView />
    </Suspense>
  );
}
