'use client';
import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Skeleton } from '@/components/ui';
import { streamCoachHint } from '@/lib/puzzles';

interface CoachHintProps {
  fen: string;
  onClose: () => void;
}

/** Streams a short coach hint for the current position. */
export function CoachHint({ fen, onClose }: CoachHintProps) {
  const [text, setText] = useState('');
  const [state, setState] = useState<'loading' | 'done' | 'failed'>('loading');

  useEffect(() => {
    const ctrl = new AbortController();
    setText('');
    setState('loading');
    streamCoachHint(fen, (chunk) => setText((t) => t + chunk), ctrl.signal)
      .then((ok) => setState(ok ? 'done' : 'failed'))
      .catch(() => {
        if (!ctrl.signal.aborted) setState('failed');
      });
    return () => ctrl.abort();
  }, [fen]);

  return (
    <div className="border-l border-primary/60 pl-4" aria-live="polite">
      <div className="flex items-baseline justify-between">
        <span className="eyebrow">Coach hint</span>
        <button
          type="button"
          onClick={onClose}
          className="text-[12px] text-bone-faint transition-colors duration-400 ease-expo hover:text-bone"
        >
          Dismiss
        </button>
      </div>
      <div className="mt-2 text-[14px] leading-relaxed text-bone-dim [&_p+p]:mt-2">
        {text && <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>}
        {!text && state === 'loading' && (
          <div className="flex flex-col gap-2 pt-1">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        )}
        {state === 'failed' && !text && (
          <p className="text-bone-faint">The coach is offline. Look for checks, captures and threats first.</p>
        )}
      </div>
    </div>
  );
}
