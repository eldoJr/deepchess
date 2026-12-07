'use client';
import { IndexList, IndexRow, Meter, Section, Skeleton } from '@/components/ui';
import { OPENINGS, type Opening } from '@/lib/openings';
import { summarizeOpening, useOpeningStore } from '@/store/openingStore';
import type { Color } from '@/lib/chess';
import { useMounted } from './useMounted';

function RowMeta({ opening }: { opening: Opening }) {
  const progress = useOpeningStore((s) => s.progress);
  const sum = summarizeOpening(opening, progress);
  return (
    <span className="flex w-[148px] flex-col items-end gap-2">
      <span className="tnum font-mono text-[12px] text-bone-dim">
        {sum.seen}/{sum.total} lines{sum.seen > 0 && sum.due > 0 ? ` · ${sum.due} due` : ''}
      </span>
      <Meter value={sum.mastery} className="w-full" label={`${opening.name} mastery`} />
    </span>
  );
}

function SideList({ side, title, accent }: { side: Color; title: string; accent: string }) {
  const list = OPENINGS.filter((o) => o.side === side);
  let n = 0;
  return (
    <Section title={title} accent={accent}>
      <IndexList>
        {list.map((o, i) => {
          n += 1;
          return (
            <IndexRow
              key={o.id}
              n={n}
              size="md"
              index={i}
              href={`/train/openings?id=${o.id}`}
              title={o.name}
              note={o.idea}
              meta={<RowMeta opening={o} />}
            />
          );
        })}
      </IndexList>
    </Section>
  );
}

export function OpeningPicker() {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-20">
      <SideList side="white" title="White" accent="repertoire" />
      <SideList side="black" title="Black" accent="repertoire" />
    </div>
  );
}
