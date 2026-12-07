import type { ReactNode } from 'react';

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center border border-ink-line-strong px-1 font-mono text-[10px] text-bone-dim">
      {children}
    </kbd>
  );
}
