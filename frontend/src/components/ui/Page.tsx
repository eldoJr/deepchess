import type { ReactNode } from 'react';
import { Reveal } from './Reveal';

const WIDTHS = {
  narrow: 'max-w-[880px]',
  default: 'max-w-[1240px]',
  wide: 'max-w-[1520px]',
  full: 'max-w-none',
} as const;

interface PageProps {
  children: ReactNode;
  width?: keyof typeof WIDTHS;
  className?: string;
}

/** Standard page container: generous gutters, centred, bottom breathing room. */
export function Page({ children, width = 'default', className = '' }: PageProps) {
  return <div className={`mx-auto w-full ${WIDTHS[width]} px-4 pb-20 pt-16 sm:px-8 sm:pb-28 sm:pt-10 lg:px-12 ${className}`}>{children}</div>;
}

interface PageHeaderProps {
  /** Small mono label above the title, e.g. "Train — Tactics". */
  eyebrow: string;
  /** Main title. Use `accent` for the italic serif word that follows it. */
  title: string;
  accent?: string;
  description?: ReactNode;
  /** Right-aligned slot for actions or a stat strip. */
  aside?: ReactNode;
  size?: 'lg' | 'md';
  /** Tighter spacing below the header, for pages whose content should stay on screen (boards). */
  compact?: boolean;
}

/** Editorial page header: eyebrow, tight display title with a serif accent, short lede. */
export function PageHeader({ eyebrow, title, accent, description, aside, size = 'lg', compact = false }: PageHeaderProps) {
  return (
    <header className={`flex flex-wrap items-end justify-between gap-x-12 gap-y-6 ${compact ? 'mb-6 sm:mb-8' : 'mb-10 sm:mb-14'}`}>
      <div className="min-w-0">
        <Reveal index={0}>
          <span className="eyebrow">{eyebrow}</span>
        </Reveal>
        <Reveal index={1}>
          <h1
            className={`display mt-4 text-bone ${
              size === 'lg' ? 'text-[clamp(44px,5vw,84px)]' : 'text-[clamp(34px,3.6vw,56px)]'
            }`}
          >
            {title}
            {accent && (
              <>
                {' '}
                <span className="display-serif text-primary">{accent}</span>
              </>
            )}
          </h1>
        </Reveal>
        {description && (
          <Reveal index={2}>
            <p className="mt-5 max-w-[52ch] text-[15px] leading-relaxed text-bone-dim">{description}</p>
          </Reveal>
        )}
      </div>
      {aside && <Reveal index={3}>{aside}</Reveal>}
    </header>
  );
}

interface SectionProps {
  title: string;
  accent?: string;
  /** Right side of the heading row (links, filters). */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** A titled block separated by whitespace, not boxes. */
export function Section({ title, accent, action, children, className = '' }: SectionProps) {
  return (
    <section className={`mt-20 first:mt-0 ${className}`}>
      <div className="mb-5 flex items-baseline justify-between gap-6">
        <h2 className="display text-[30px] text-bone">
          {title}
          {accent && <span className="display-serif text-bone-dim"> {accent}</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
