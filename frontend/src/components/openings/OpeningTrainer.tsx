'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Shuffle } from 'lucide-react';
import { ButtonLink, EmptyState, Page, PageHeader } from '@/components/ui';
import { OPENING_BY_ID, OPENINGS, lineKey } from '@/lib/openings';
import { learnedKeys, summarizeOpening, useOpeningStore } from '@/store/openingStore';
import { OpeningDrill, type DrillMode } from './OpeningDrill';
import { OpeningPicker } from './OpeningPicker';
import { useMounted } from './useMounted';

const BACK_HREF = '/train/openings';

function BackLink() {
  return (
    <Link
      href={BACK_HREF}
      className="mb-8 inline-flex items-center gap-2 text-[13px] text-bone-faint transition-colors duration-400 ease-expo hover:text-bone"
    >
      <ArrowLeft size={14} strokeWidth={1.5} /> All openings
    </Link>
  );
}

function MixedReview() {
  const progress = useOpeningStore((s) => s.progress);
  const pool = useMemo(() => learnedKeys(progress), [progress]);
  // The pool grows as lines are recorded; freeze it so the session does not reshuffle mid-run.
  const [frozen] = useState(pool);
  if (frozen.length === 0) {
    return (
      <EmptyState
        title="Nothing to review yet."
        body="Mixed review draws from openings you have started. Drill a line or two first and they will show up here."
        actions={<ButtonLink href={BACK_HREF} variant="primary">Choose an opening</ButtonLink>}
      />
    );
  }
  return (
    <>
      <BackLink />
      <OpeningDrill pool={frozen} mode="drill" heading="Mixed review" backHref={BACK_HREF} />
    </>
  );
}

function SingleOpening({ id }: { id: string }) {
  const opening = OPENING_BY_ID[id];
  const [mode, setMode] = useState<DrillMode>('learn');
  const pool = useMemo(() => (opening ? opening.lines.map((_, i) => lineKey(opening.id, i)) : []), [opening]);
  if (!opening) {
    return (
      <EmptyState
        title="That opening is not in the book."
        body="The link may be out of date. Pick one from the repertoire."
        actions={<ButtonLink href={BACK_HREF} variant="primary">All openings</ButtonLink>}
      />
    );
  }
  return (
    <>
      <BackLink />
      <OpeningDrill
        pool={pool}
        mode={mode}
        onModeChange={setMode}
        heading={`${opening.side === 'white' ? 'White' : 'Black'} repertoire`}
        backHref={BACK_HREF}
      />
    </>
  );
}

export function OpeningTrainer() {
  const params = useSearchParams();
  const id = params.get('id');
  const review = params.get('mode') === 'mixed';
  const mounted = useMounted();
  const progress = useOpeningStore((s) => s.progress);
  const dueTotal = mounted
    ? OPENINGS.reduce((n, o) => {
        const s = summarizeOpening(o, progress);
        return n + (s.seen > 0 ? s.due : 0);
      }, 0)
    : 0;

  if (id || review) {
    return (
      <Page width="default">
        {!mounted ? null : review ? <MixedReview /> : <SingleOpening id={id ?? ''} />}
      </Page>
    );
  }

  return (
    <Page width="default">
      <PageHeader
        eyebrow="Train — Openings"
        title="Opening"
        accent="trainer"
        description="Play the book move, get the next one asked again just before you forget it. Wrong moves show the answer and let you retry."
        aside={
          <ButtonLink href="/train/openings?mode=mixed" variant="secondary" icon={<Shuffle size={14} strokeWidth={1.5} />}>
            Mixed review{dueTotal > 0 ? ` · ${dueTotal} due` : ''}
          </ButtonLink>
        }
      />
      <OpeningPicker />
    </Page>
  );
}
