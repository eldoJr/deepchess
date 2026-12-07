'use client';
import { Page, PageHeader } from '@/components/ui';
import { PuzzleTrainer } from '@/components/train/tactics/PuzzleTrainer';
import type { PuzzleSource } from '@/lib/puzzles';

const DAILY: PuzzleSource = { kind: 'daily' };

export default function PuzzlesPage() {
  return (
    <Page width="wide">
      <PageHeader eyebrow="Train — Tactics" title="Find the" accent="move." size="md" />
      <PuzzleTrainer initial={DAILY} />
    </Page>
  );
}
