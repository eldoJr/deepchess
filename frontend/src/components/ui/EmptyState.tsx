import type { ReactNode } from 'react';

interface EmptyStateProps {
  /** One serif line, e.g. "The board is quiet." */
  title: string;
  body?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/** Quiet, editorial empty state framed by hairlines. */
export function EmptyState({ title, body, actions, className = '' }: EmptyStateProps) {
  return (
    <div className={`border-y border-ink-line py-14 ${className}`}>
      <p className="display-serif text-[28px] leading-tight text-bone-dim">{title}</p>
      {body && <div className="mt-3 max-w-[56ch] text-[14px] leading-relaxed text-bone-faint">{body}</div>}
      {actions && <div className="mt-7 flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
