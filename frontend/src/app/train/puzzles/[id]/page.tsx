'use client';
import { useMemo } from 'react';
import { useParams } from 'next/navigation';
import { Page, PageHeader } from '@/components/ui';
import { PuzzleTrainer } from '@/components/train/tactics/PuzzleTrainer';
import type { PuzzleSource } from '@/lib/puzzles';

export default function PuzzleByIdPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const source = useMemo<PuzzleSource>(() => ({ kind: 'id', id }), [id]);
  return (
    <Page width="wide">
      <PageHeader eyebrow={`Train — Puzzle ${id}`} title="Find the" accent="move." size="md" />
      <PuzzleTrainer initial={source} />
    </Page>
  );
}
