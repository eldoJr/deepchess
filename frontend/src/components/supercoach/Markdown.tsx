'use client';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

const components: Components = {
  p: ({ children }) => <p className="mb-4 leading-[1.7] last:mb-0">{children}</p>,
  h1: ({ children }) => <h3 className="display mb-3 mt-7 text-[24px] text-bone first:mt-0">{children}</h3>,
  h2: ({ children }) => <h3 className="display mb-3 mt-7 text-[22px] text-bone first:mt-0">{children}</h3>,
  h3: ({ children }) => <h4 className="display mb-2 mt-6 text-[18px] text-bone first:mt-0">{children}</h4>,
  h4: ({ children }) => <h4 className="eyebrow mb-2 mt-6 first:mt-0">{children}</h4>,
  strong: ({ children }) => <strong className="font-semibold text-bone">{children}</strong>,
  em: ({ children }) => <em className="display-serif text-[1.08em] text-bone">{children}</em>,
  ul: ({ children }) => <ul className="mb-4 flex list-none flex-col gap-2 last:mb-0">{children}</ul>,
  ol: ({ children }) => <ol className="mb-4 flex list-decimal flex-col gap-2 pl-5 marker:font-mono marker:text-bone-faint last:mb-0">{children}</ol>,
  li: ({ children }) => (
    <li className="relative pl-5 leading-[1.65] before:absolute before:left-0 before:top-[0.7em] before:h-px before:w-2.5 before:bg-primary [ol>&]:pl-1 [ol>&]:before:hidden">
      {children}
    </li>
  ),
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline decoration-primary/40 underline-offset-4 transition-colors duration-400 ease-expo hover:decoration-primary">
      {children}
    </a>
  ),
  blockquote: ({ children }) => <blockquote className="display-serif my-5 border-l border-primary pl-5 text-[19px] leading-snug text-bone-dim">{children}</blockquote>,
  hr: () => <hr className="my-6 border-ink-line" />,
  code: ({ className, children }) =>
    className ? (
      <code className={`${className} font-mono text-[13px]`}>{children}</code>
    ) : (
      <code className="tnum border border-ink-line bg-surface px-1.5 py-px font-mono text-[0.88em] text-bone">{children}</code>
    ),
  pre: ({ children }) => <pre className="my-4 overflow-x-auto border border-ink-line bg-surface p-4 text-bone-dim">{children}</pre>,
  table: ({ children }) => (
    <div className="my-5 overflow-x-auto">
      <table className="w-full border-collapse text-left text-[13.5px]">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="eyebrow border-b border-ink-line-strong px-3 py-2 font-medium">{children}</th>,
  td: ({ children }) => <td className="tnum border-b border-ink-line px-3 py-2 text-bone-dim">{children}</td>,
};

/** Markdown styled with the design tokens. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="text-[15px] text-bone-dim">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
