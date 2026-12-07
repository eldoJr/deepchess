'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, Trash2 } from 'lucide-react';
import { Button, ButtonLink, EmptyState, Input, Page, PageHeader, Reveal, Segmented, Skeleton, Stat, StatStrip, Tag } from '@/components/ui';
import { apiClient } from '@/lib/api/client';
import type { Color } from '@/lib/chess';
import { EASE_EXPO } from '@/lib/motion';
import { useLibraryStore } from '@/store/libraryStore';
import type { Game } from '@/types';

type Filter = 'all' | 'win' | 'loss' | 'draw';
type SortKey = 'newest' | 'oldest' | 'name';
type Outcome = 'win' | 'loss' | 'draw' | null;

interface Row {
  id: string;
  white: string;
  black: string;
  result: string;
  opening: string | null;
  createdAt: string;
  playerColor: Color | null;
  local: boolean;
  source: string;
}

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'win', label: 'Wins' },
  { value: 'loss', label: 'Losses' },
  { value: 'draw', label: 'Draws' },
] as const;

const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'name', label: 'Name' },
] as const;

function outcomeOf(result: string, color: Color | null): Outcome {
  if (result === '1/2-1/2') return 'draw';
  if (!color || (result !== '1-0' && result !== '0-1')) return null;
  const whiteWon = result === '1-0';
  return whiteWon === (color === 'white') ? 'win' : 'loss';
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function resultTone(o: Outcome): 'good' | 'bad' | 'default' {
  return o === 'win' ? 'good' : o === 'loss' ? 'bad' : 'default';
}

export default function DashboardPage() {
  const local = useLibraryStore((s) => s.games);
  const remove = useLibraryStore((s) => s.remove);
  const [mounted, setMounted] = useState(false);
  const [remote, setRemote] = useState<Game[]>([]);
  const [remoteState, setRemoteState] = useState<'loading' | 'ok' | 'failed'>('loading');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<SortKey>('newest');
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    let alive = true;
    apiClient
      .get<Game[]>('/games')
      .then((games) => {
        if (!alive) return;
        setRemote(Array.isArray(games) ? games : []);
        setRemoteState('ok');
      })
      .catch(() => alive && setRemoteState('failed'));
    return () => {
      alive = false;
    };
  }, []);

  const rows = useMemo<Row[]>(() => {
    const known = new Set(local.flatMap((g) => (g.remoteId ? [g.remoteId] : [])));
    const mine: Row[] = local.map((g) => ({
      id: g.id, white: g.white, black: g.black, result: g.result, opening: g.opening, createdAt: g.createdAt, playerColor: g.playerColor, local: true, source: g.source,
    }));
    const theirs: Row[] = remote
      .filter((g) => !known.has(g.id))
      .map((g) => ({ id: g.id, white: g.white, black: g.black, result: g.result, opening: g.opening, createdAt: g.created_at, playerColor: null, local: false, source: 'server' }));
    return [...mine, ...theirs];
  }, [local, remote]);

  const totals = useMemo(() => {
    const t = { win: 0, loss: 0, draw: 0 };
    for (const r of rows) {
      const o = outcomeOf(r.result, r.playerColor);
      if (o) t[o] += 1;
    }
    return t;
  }, [rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (filter !== 'all' && outcomeOf(r.result, r.playerColor) !== filter) return false;
      return !q || `${r.white} ${r.black} ${r.opening ?? ''}`.toLowerCase().includes(q);
    });
    const time = (r: Row) => new Date(r.createdAt).getTime() || 0;
    return list.sort((a, b) => (sort === 'newest' ? time(b) - time(a) : sort === 'oldest' ? time(a) - time(b) : `${a.white}${a.black}`.localeCompare(`${b.white}${b.black}`)));
  }, [rows, filter, query, sort]);

  const loading = !mounted || (remoteState === 'loading' && rows.length === 0);

  return (
    <Page>
      <PageHeader
        eyebrow="Library"
        title="My"
        accent="games."
        description="Everything you have played or imported. Saved on this device first, merged with your account when the server is reachable."
        aside={
          <ButtonLink href="/import" variant="primary">
            Import PGN
          </ButtonLink>
        }
      />
      <Reveal index={3}>
        <StatStrip>
          <Stat label="Games" value={rows.length} loading={loading} size="lg" />
          <Stat label="Wins" value={totals.win} tone="good" loading={loading} size="lg" />
          <Stat label="Losses" value={totals.loss} tone="bad" loading={loading} size="lg" />
          <Stat label="Draws" value={totals.draw} loading={loading} size="lg" />
        </StatStrip>
      </Reveal>

      <Reveal index={4} className="mt-14">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-6">
          <Segmented options={FILTERS} value={filter} onChange={setFilter} label="Filter by result" />
          <div className="flex flex-wrap items-center gap-4">
            <Segmented options={SORTS} value={sort} onChange={setSort} label="Sort" size="sm" />
            <div className="relative w-64">
              <Search size={15} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-bone-faint" />
              <label htmlFor="game-search" className="sr-only">
                Search games
              </label>
              <Input id="game-search" type="search" name="q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Player or opening" className="pl-9" autoComplete="off" />
            </div>
          </div>
        </div>

        {remoteState === 'failed' && !loading && (
          <p className="mb-4 text-[12.5px] text-bone-faint" role="status">
            Server games are unavailable right now. Showing what is saved on this device.
          </p>
        )}

        {loading ? (
          <div className="flex flex-col gap-px" role="status" aria-label="Loading games">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-[72px] w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No games yet."
            body="Play a bot, or import a PGN, and the game lands here ready for review."
            actions={
              <>
                <ButtonLink href="/import" variant="primary">
                  Import a PGN
                </ButtonLink>
                <ButtonLink href="/play">Play a game</ButtonLink>
              </>
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState
            title="Nothing matches."
            body="Try a different filter or search term."
            actions={
              <Button
                onClick={() => {
                  setFilter('all');
                  setQuery('');
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {visible.map((r, i) => {
                const outcome = outcomeOf(r.result, r.playerColor);
                return (
                  <motion.li
                    key={r.id}
                    layout="position"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.6, ease: EASE_EXPO, delay: Math.min(i, 10) * 0.03 }}
                    className="group relative flex items-center gap-4 border-t border-ink-line"
                  >
                    <span aria-hidden="true" className="absolute inset-x-0 top-[-1px] h-px origin-left scale-x-0 bg-primary transition-transform duration-600 ease-expo group-hover:scale-x-100" />
                    <Link href={`/analysis?game=${encodeURIComponent(r.id)}`} className="flex min-w-0 flex-1 items-center gap-6 py-5">
                      <span className="tnum hidden w-28 shrink-0 font-mono text-[12px] text-bone-faint md:block">{formatDate(r.createdAt)}</span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1 transition-transform duration-600 ease-expo group-hover:translate-x-1.5">
                        <span className="display truncate text-[22px] text-bone">
                          {r.white} <span className="display-serif text-bone-dim">vs</span> {r.black}
                        </span>
                        <span className="truncate text-[13px] text-bone-faint">{r.opening ?? 'Opening unknown'}</span>
                      </span>
                      <span className="hidden shrink-0 sm:block">
                        <Tag>{r.source}</Tag>
                      </span>
                      <span className="shrink-0">
                        <Tag tone={resultTone(outcome)}>{r.result}</Tag>
                      </span>
                    </Link>
                    {r.local &&
                      (confirming === r.id ? (
                        <span className="flex shrink-0 items-center gap-1">
                          <Button size="sm" variant="danger" onClick={() => { remove(r.id); setConfirming(null); }}>
                            Delete
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                            Keep
                          </Button>
                        </span>
                      ) : (
                        <Button size="sm" variant="ghost" aria-label={`Delete game ${r.white} vs ${r.black}`} onClick={() => setConfirming(r.id)}>
                          <Trash2 size={15} strokeWidth={1.5} />
                        </Button>
                      ))}
                  </motion.li>
                );
              })}
            </AnimatePresence>
            <li className="border-t border-ink-line" aria-hidden="true" />
          </ul>
        )}
      </Reveal>
    </Page>
  );
}
