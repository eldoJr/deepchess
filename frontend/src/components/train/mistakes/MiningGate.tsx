'use client';
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { ButtonLink, EmptyState, Skeleton } from '@/components/ui';
import type { MistakeBank } from '@/hooks/useMistakeBank';
import { ScanStrip } from './ScanStrip';

interface MiningGateProps {
  bank: MistakeBank;
  /** What this page trains on, used in the "clean record" copy. */
  kind: 'mistakes' | 'conversions';
  hasItems: boolean;
  children: ReactNode;
}

const CLEAN = {
  mistakes: {
    title: 'A clean record.',
    body: 'The engine found no mistakes or blunders in the games scanned so far. Play more games and any slips will show up here.',
  },
  conversions: {
    title: 'No squandered wins.',
    body: 'None of the scanned games slipped away after you were three pawns up. Keep playing and this list will fill if one does.',
  },
} as const;

/** Chooses between skeleton, first-scan progress, empty states and the page content. */
export function MiningGate({ bank, kind, hasItems, children }: MiningGateProps) {
  const { ready, scan, sourcesLoading } = bank;
  if (!ready) {
    return (
      <div className="flex flex-col gap-4" aria-hidden="true">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (hasItems) {
    return (
      <>
        <ScanStrip bank={bank} />
        {children}
      </>
    );
  }
  if (scan.status !== 'complete') return <ScanStrip bank={bank} variant="hero" />;
  if (sourcesLoading) return <Skeleton className="h-64 w-full" />;
  if (scan.total === 0) {
    return (
      <EmptyState
        title="No games to read yet."
        body="Games you play on DeepChess, or import from a PGN, are scanned automatically. Once the engine has read a few, your mistakes appear here."
        actions={
          <>
            <ButtonLink href="/play" variant="primary" trailing={<ArrowRight size={14} strokeWidth={1.75} />}>
              Play a game
            </ButtonLink>
            <ButtonLink href="/import">Import games</ButtonLink>
          </>
        }
      />
    );
  }
  return (
    <EmptyState
      title={CLEAN[kind].title}
      body={`${CLEAN[kind].body} (${scan.total} ${scan.total === 1 ? 'game' : 'games'} scanned.)`}
      actions={<ButtonLink href="/play">Play another game</ButtonLink>}
    />
  );
}
