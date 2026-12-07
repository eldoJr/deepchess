'use client';
import { Reveal, Page, PageHeader, Section, Meter, Skeleton, Button } from '@/components/ui';
import { Crumb, HeadlineStats, Notice } from '@/components/supercoach/Parts';
import { localInsight, useLocalSnapshot, usePost } from '@/components/supercoach/useSupercoach';
import { useDashboard } from '@/hooks/useDashboard';

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

interface Insight {
  insight: string;
}

export default function SupercoachTodayPage() {
  const dash = useDashboard();
  const local = useLocalSnapshot();
  const insight = usePost<Insight>('/chat/supercoach/insight', !dash.loading);
  const stats = dash.data?.stats;
  const text = insight.data?.insight?.trim() || null;
  const fallback = local ? localInsight(local) : null;

  return (
    <Page width="default">
      <Crumb />
      <PageHeader
        eyebrow="Supercoach — Today"
        title="Your day,"
        accent="read back."
        description="This week measured against your own baseline, with a short note on what stands out."
      />
      <Reveal index={3}>
        <HeadlineStats dash={dash} local={local} />
      </Reveal>

      <Section title="Coach’s" accent="take" className="mt-20">
        {insight.loading ? (
          <div className="flex max-w-[62ch] flex-col gap-3" aria-busy="true" aria-label="Writing the coach’s take">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-[88%]" />
            <Skeleton className="h-6 w-[64%]" />
          </div>
        ) : text ? (
          <blockquote className="display-serif max-w-[34ch] text-[34px] leading-[1.15] text-bone">{text}</blockquote>
        ) : (
          <div className="flex flex-col gap-6">
            <p className="display-serif max-w-[34ch] text-[30px] leading-[1.2] text-bone-dim">{fallback ?? '\u00a0'}</p>
            {insight.error && (
              <Notice
                title="The written take did not arrive."
                body="The coaching server could not be reached. What you see above is computed from games saved on this device."
                onRetry={insight.reload}
                retrying={insight.loading}
              />
            )}
          </div>
        )}
      </Section>

      <div className="mt-20 grid gap-16 md:grid-cols-2">
        <Section title="Weekly" accent="streak" className="!mt-0">
          <div className="flex items-center justify-between border-y border-ink-line py-6">
            {DAYS.map((d, i) => {
              const on = stats?.streakDays?.[i] === true;
              return (
                <span
                  key={i}
                  title={on ? 'Played' : 'Rest day'}
                  className={`flex h-10 w-10 items-center justify-center border font-mono text-[13px] ${
                    on ? 'border-primary bg-primary text-primary-ink' : 'border-ink-line text-bone-faint'
                  }`}
                >
                  {d}
                </span>
              );
            })}
          </div>
        </Section>
        <Section title="Puzzle" accent="form" className="!mt-0">
          <div className="border-y border-ink-line py-6">
            {dash.loading ? (
              <Skeleton className="h-12 w-40" />
            ) : stats ? (
              <>
                <div className="flex items-baseline gap-4">
                  <span className="display tnum text-[44px] text-bone">{Math.round(stats.puzzleAccuracy)}%</span>
                  <span className="text-[13px] text-bone-faint">{stats.puzzlesSolved} solved</span>
                </div>
                <Meter value={stats.puzzleAccuracy / 100} className="mt-5" label="Puzzle accuracy" />
              </>
            ) : (
              <div className="flex flex-col items-start gap-4">
                <p className="display-serif text-[22px] text-bone-dim">Puzzle stats need the server.</p>
                <Button size="sm" onClick={() => window.location.reload()}>
                  Reload
                </Button>
              </div>
            )}
          </div>
        </Section>
      </div>
    </Page>
  );
}
