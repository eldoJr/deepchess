import { IndexList, IndexRow, Page, PageHeader } from '@/components/ui';

const TOOLS = [
  { href: '/analysis', title: 'Analysis board', note: 'Free analysis with live Stockfish lines and a coach.', meta: 'Engine' },
  { href: '/import', title: 'Game review', note: 'Import a PGN, then grade every move.', meta: 'PGN' },
  { href: '/tools/editor', title: 'Board editor', note: 'Build any position, validate it, export the FEN.', meta: 'FEN' },
  { href: '/tools/next-move', title: 'Next move', note: 'The engine\u2019s best continuation from any position.', meta: 'Engine' },
  { href: '/tools/elo', title: 'Elo calculator', note: 'What a result does to your rating.', meta: 'Rating' },
  { href: '/dashboard', title: 'My games', note: 'Your library of played and imported games.', meta: 'Library' },
  { href: '/openings', title: 'Opening explorer', note: 'Walk the main lines and learn the ideas.', meta: 'Theory' },
] as const;

export default function ToolsPage() {
  return (
    <Page width="narrow">
      <PageHeader eyebrow="Tools" title="The" accent="workbench." description="Standalone utilities for analysis and preparation. All of them run in your browser." />
      <IndexList>
        {TOOLS.map((t, i) => (
          <IndexRow
            key={t.href}
            n={i + 1}
            index={i}
            href={t.href}
            title={t.title}
            note={t.note}
            meta={<span className="eyebrow">{t.meta}</span>}
          />
        ))}
      </IndexList>
    </Page>
  );
}
