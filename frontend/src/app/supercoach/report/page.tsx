'use client';
import { RefreshCw } from 'lucide-react';
import { Button, Meter, Page, PageHeader, Reveal, Section, Skeleton } from '@/components/ui';
import { Crumb, Notice } from '@/components/supercoach/Parts';
import { Markdown } from '@/components/supercoach/Markdown';
import { useLocalSnapshot, usePost, type LocalSnapshot } from '@/components/supercoach/useSupercoach';
import { useDashboard, type DashboardSummary } from '@/hooks/useDashboard';
import { OPENINGS } from '@/lib/openings';
import { summarizeOpening, useOpeningStore } from '@/store/openingStore';

interface Report {
  blunders: string;
  discipline: string;
  tactics: string;
  conversion: string;
  preparation: string;
  priority: string;
}

type SectionKey = Exclude<keyof Report, 'priority'>;

interface SectionDef {
  key: SectionKey;
  title: string;
  basis: string;
}

const SECTIONS: readonly SectionDef[] = [
  { key: 'blunders', title: 'Blunders', basis: 'Share of games not lost' },
  { key: 'discipline', title: 'Discipline', basis: 'Puzzle accuracy' },
  { key: 'tactics', title: 'Tactics', basis: 'Puzzle accuracy' },
  { key: 'conversion', title: 'Conversion', basis: 'Share of games won' },
  { key: 'preparation', title: 'Preparation', basis: 'Opening drill mastery' },
];

const pct = (n: number, of: number): number | null => (of > 0 ? Math.round((n / of) * 100) : null);

function scoresFor(
  data: DashboardSummary | null,
  local: LocalSnapshot | null,
  prep: number | null,
): Record<SectionKey, number | null> {
  const week = data?.weekPerformance;
  const total = week && week.total > 0 ? week.total : (local?.games ?? 0);
  const wins = week && week.total > 0 ? week.wins : (local?.wins ?? 0);
  const losses = week && week.total > 0 ? week.losses : (local?.losses ?? 0);
  const puzzle = data && data.stats.puzzlesSolved > 0 ? Math.round(data.stats.puzzleAccuracy) : null;
  return {
    blunders: pct(total - losses, total),
    discipline: puzzle,
    tactics: puzzle,
    conversion: pct(wins, total),
    preparation: prep,
  };
}

function ScoreMeter({ score, label }: { score: number | null; label: string }) {
  if (score === null) return <p className="text-[12.5px] text-bone-faint">Not enough data yet.</p>;
  return <Meter value={score / 100} label={label} />;
}

export default function SupercoachReportPage() {
  const dash = useDashboard();
  const local = useLocalSnapshot();
  const report = usePost<Report>('/chat/supercoach/report', !dash.loading);
  const progress = useOpeningStore((s) => s.progress);

  const started = OPENINGS.map((o) => summarizeOpening(o, progress)).filter((s) => s.seen > 0);
  const prep = local && started.length ? Math.round((started.reduce((n, s) => n + s.mastery, 0) / started.length) * 100) : null;
  const scores = scoresFor(dash.data, local, prep);
  const written = report.data;
  const priority = written?.priority?.trim();

  return (
    <Page width="narrow">
      <Crumb />
      <PageHeader
        eyebrow="Supercoach — Report"
        title="The full"
        accent="report."
        description="Five parts, each scored from your own results and followed by what the coach makes of it."
        aside={
          <Button loading={report.loading} icon={<RefreshCw size={14} strokeWidth={1.5} />} onClick={report.reload}>
            Regenerate
          </Button>
        }
      />

      {report.error && !report.loading && (
        <div className="mb-14">
          <Notice
            title="The written report is not available."
            body="The coaching server could not be reached. Scores below are still computed from your results on this device."
            onRetry={report.reload}
          />
        </div>
      )}

      {priority && (
        <Reveal index={3} className="mb-20">
          <span className="eyebrow">Priority</span>
          <blockquote className="display-serif mt-4 text-[clamp(30px,3.4vw,46px)] leading-[1.1] text-primary">{priority}</blockquote>
        </Reveal>
      )}

      <div>
        {SECTIONS.map((s, i) => {
          const score = scores[s.key];
          const text = written?.[s.key]?.trim();
          return (
            <Reveal key={s.key} index={4 + i} distance={12}>
              <Section title={s.title} className="!mt-0 border-t border-ink-line py-10">
                <div className="grid gap-8 md:grid-cols-[120px_minmax(0,1fr)]">
                  <div className="flex flex-col gap-3">
                    <span className="eyebrow">{String(i + 1).padStart(2, '0')}</span>
                    <span className="display tnum text-[56px] text-bone">{score === null ? '—' : score}</span>
                    <span className="text-[12px] text-bone-faint">{s.basis}</span>
                  </div>
                  <div className="min-w-0">
                    <ScoreMeter score={score} label={`${s.title} score`} />
                    <div className="mt-6">
                      {report.loading ? (
                        <div className="flex flex-col gap-3" aria-busy="true">
                          <Skeleton className="h-4 w-full" />
                          <Skeleton className="h-4 w-[92%]" />
                          <Skeleton className="h-4 w-[70%]" />
                        </div>
                      ) : text ? (
                        <Markdown>{text}</Markdown>
                      ) : (
                        <p className="display-serif text-[20px] text-bone-faint">No written analysis for this part yet.</p>
                      )}
                    </div>
                  </div>
                </div>
              </Section>
            </Reveal>
          );
        })}
      </div>
    </Page>
  );
}
