'use client';
import { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Search } from 'lucide-react';
import { ResponsiveBoard } from '@/components/board/ResponsiveBoard';
import {
  Button,
  ButtonLink,
  EmptyState,
  IndexList,
  IndexRow,
  Input,
  Page,
  PageHeader,
  Reveal,
  Segmented,
  Tag,
  type SegmentedOption,
} from '@/components/ui';
import { START_FEN, formatLine, parseUci, type Color } from '@/lib/chess';
import { OPENINGS, bookUci, lineFens, matchesFilter, type Opening, type OpeningFilter } from '@/lib/openings';

type SideFilter = 'all' | Color;

const FILTERS: SegmentedOption<OpeningFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'e4', label: 'e4' },
  { value: 'd4', label: 'd4' },
  { value: 'flank', label: 'Flank' },
];
const SIDES: SegmentedOption<SideFilter>[] = [
  { value: 'all', label: 'Both sides' },
  { value: 'white', label: 'White' },
  { value: 'black', label: 'Black' },
];
const STEP_MS = 900;

function Preview({ opening }: { opening: Opening }) {
  const reduced = useReducedMotion();
  const [lineIdx, setLineIdx] = useState(0);
  const [ply, setPly] = useState(0);
  const [playing, setPlaying] = useState(!reduced);

  const line = opening.lines[lineIdx] ?? opening.lines[0];
  const fens = useMemo(() => lineFens(line.moves), [line]);
  const total = line.moves.length;

  useEffect(() => {
    setLineIdx(0);
    setPly(0);
    setPlaying(!reduced);
  }, [opening.id, reduced]);

  useEffect(() => {
    if (!playing) return;
    if (ply >= total) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setPly((p) => p + 1), ply === 0 ? 500 : STEP_MS);
    return () => clearTimeout(t);
  }, [playing, ply, total]);

  const pickLine = (i: number) => {
    setLineIdx(i);
    setPly(0);
    setPlaying(!reduced);
  };
  const step = (d: number) => {
    setPlaying(false);
    setPly((p) => Math.max(0, Math.min(total, p + d)));
  };
  const toggle = () => {
    if (ply >= total) setPly(0);
    setPlaying((p) => !p);
  };

  const lastMove = useMemo(() => {
    if (ply === 0) return null;
    const uci = bookUci(fens[ply - 1], line.moves[ply - 1]);
    if (!uci) return null;
    const { from, to } = parseUci(uci);
    return [from, to] as const;
  }, [ply, fens, line]);

  const fen = fens[Math.min(ply, fens.length - 1)] ?? START_FEN;
  const shown = formatLine(START_FEN, line.moves.slice(0, ply));
  const finalFen = fens[fens.length - 1] ?? START_FEN;

  return (
    <div className="flex flex-col gap-6">
      <ResponsiveBoard fen={fen} orientation={opening.side} movable="none" isInteractive={false} lastMove={lastMove} max={480} />
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1" role="group" aria-label="Line playback">
          <Button size="sm" variant="ghost" aria-label="Restart line" icon={<RotateCcw size={14} strokeWidth={1.5} />} onClick={() => { setPlaying(false); setPly(0); }} />
          <Button size="sm" variant="ghost" aria-label="Previous move" disabled={ply === 0} icon={<ChevronLeft size={16} strokeWidth={1.5} />} onClick={() => step(-1)} />
          <Button
            size="sm"
            variant="secondary"
            aria-label={playing ? 'Pause' : 'Play'}
            icon={playing ? <Pause size={14} strokeWidth={1.5} /> : <Play size={14} strokeWidth={1.5} />}
            onClick={toggle}
          />
          <Button size="sm" variant="ghost" aria-label="Next move" disabled={ply >= total} icon={<ChevronRight size={16} strokeWidth={1.5} />} onClick={() => step(1)} />
        </div>
        <span className="tnum font-mono text-[12px] text-bone-faint">
          {ply}/{total}
        </span>
      </div>
      <p className="tnum min-h-[44px] font-mono text-[13px] leading-relaxed text-bone-dim" aria-live="polite">
        {shown || 'Start position'}
      </p>
      <div>
        <span className="eyebrow">Main lines</span>
        <ul className="mt-3">
          {opening.lines.map((l, i) => (
            <li key={l.name} className="border-t border-ink-line last:border-b">
              <button
                type="button"
                onClick={() => pickLine(i)}
                aria-current={i === lineIdx ? 'true' : undefined}
                className={`flex w-full items-center justify-between gap-3 py-3 text-left text-[14px] transition-colors duration-400 ease-expo ${
                  i === lineIdx ? 'text-primary' : 'text-bone-dim hover:text-bone'
                }`}
              >
                <span className="truncate">{l.name}</span>
                <span className="tnum font-mono text-[12px] text-bone-faint">{l.moves.length} plies</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/train/openings?id=${opening.id}`} variant="primary">
          Drill this
        </ButtonLink>
        <ButtonLink href={`/analysis?fen=${encodeURIComponent(finalFen)}`}>Analyze</ButtonLink>
      </div>
    </div>
  );
}

export function OpeningExplorer() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<OpeningFilter>('all');
  const [side, setSide] = useState<SideFilter>('all');
  const [selectedId, setSelectedId] = useState<string>(OPENINGS[0].id);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return OPENINGS.filter(
      (o) =>
        matchesFilter(o, filter) &&
        (side === 'all' || o.side === side) &&
        (q === '' || o.name.toLowerCase().includes(q) || o.eco.toLowerCase().includes(q) || o.lines.some((l) => l.name.toLowerCase().includes(q))),
    );
  }, [query, filter, side]);

  const selected = results.find((o) => o.id === selectedId) ?? results[0];

  const reset = () => {
    setQuery('');
    setFilter('all');
    setSide('all');
  };

  return (
    <Page width="default">
      <PageHeader
        eyebrow="Theory"
        title="Opening"
        accent="explorer"
        description="Eighteen openings, each with its main lines. Watch a line play out, then drill it until it sticks."
      />
      <Reveal index={3}>
        <div className="mb-8 flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="relative w-[280px]">
            <Search size={15} strokeWidth={1.5} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-bone-faint" aria-hidden="true" />
            <Input
              type="search"
              aria-label="Search openings"
              placeholder="Search by name or ECO"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Segmented options={FILTERS} value={filter} onChange={setFilter} label="First move" />
          <Segmented options={SIDES} value={side} onChange={setSide} label="Side" />
        </div>
      </Reveal>
      {results.length === 0 || !selected ? (
        <EmptyState
          title="No opening matches."
          body="Try a shorter search, or clear the filters."
          actions={<Button onClick={reset}>Clear filters</Button>}
        />
      ) : (
        <div className="grid gap-16 lg:grid-cols-[minmax(0,1fr)_480px]">
          <IndexList>
            {results.map((o, i) => (
              <IndexRow
                key={o.id}
                n={i + 1}
                size="md"
                index={Math.min(i, 10)}
                title={o.name}
                note={o.idea}
                accent={o.id === selected.id}
                onClick={() => setSelectedId(o.id)}
                meta={
                  <span className="flex items-center gap-2">
                    <Tag tone={o.side === 'white' ? 'default' : 'primary'}>{o.side}</Tag>
                    <span className="tnum font-mono text-[12px] text-bone-faint">{o.eco}</span>
                  </span>
                }
              />
            ))}
          </IndexList>
          <div className="lg:sticky lg:top-10 lg:self-start">
            <div className="mb-6">
              <span className="eyebrow">
                {selected.eco} · {selected.tags.join(' · ')}
              </span>
              <h2 className="display mt-3 text-[34px] text-bone">{selected.name}</h2>
            </div>
            <Preview opening={selected} />
          </div>
        </div>
      )}
    </Page>
  );
}
