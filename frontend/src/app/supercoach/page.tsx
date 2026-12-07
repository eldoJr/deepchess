'use client';
import { Page, PageHeader, IndexList, IndexRow, Reveal, Section } from '@/components/ui';
import { HeadlineStats, Notice } from '@/components/supercoach/Parts';
import { useLocalSnapshot } from '@/components/supercoach/useSupercoach';
import { useDashboard } from '@/hooks/useDashboard';

const DESTINATIONS = [
  { href: '/supercoach/today', title: 'Today', note: 'Your numbers this week and the coach\u2019s read of them.', meta: 'Daily' },
  { href: '/supercoach/report', title: 'Report', note: 'Blunders, discipline, tactics, conversion and preparation, scored.', meta: 'Five parts' },
  { href: '/supercoach/chat', title: 'Chat', note: 'Ask anything about your games. The coach has your stats open.', meta: 'Live' },
] as const;

export default function SupercoachPage() {
  const dash = useDashboard();
  const local = useLocalSnapshot();
  return (
    <Page width="default">
      <PageHeader
        eyebrow="Supercoach"
        title="A coach that has"
        accent="read your games."
        description="Three ways in: a daily read, a full report, or a conversation. All of them start from your own results."
      />
      <Reveal index={3}>
        <HeadlineStats dash={dash} local={local} />
        {dash.error && !dash.data && !dash.loading && (
          <div className="mt-6">
            <Notice
              title="Live stats are unavailable."
              body="The server did not answer, so these numbers come from games saved on this device."
              onRetry={() => window.location.reload()}
            />
          </div>
        )}
      </Reveal>
      <Section title="Where to" accent="start" className="mt-20">
        <IndexList>
          {DESTINATIONS.map((d, i) => (
            <IndexRow key={d.href} n={i + 1} index={i} href={d.href} title={d.title} note={d.note} meta={<span className="eyebrow">{d.meta}</span>} />
          ))}
        </IndexList>
      </Section>
    </Page>
  );
}
