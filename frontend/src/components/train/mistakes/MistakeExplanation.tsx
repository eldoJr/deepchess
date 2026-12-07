'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui';
import { applyUci, formatScore } from '@/lib/chess';
import { streamCoach } from '@/lib/training/coach';
import type { Engine } from '@/lib/engine/engine';
import { SCAN_DEPTH, terminalScore } from '@/lib/training/mining';
import type { MinedPosition } from '@/lib/training/types';
import { useAuthStore } from '@/store/authStore';
import { explainMistake, scoreFor } from './explain';

interface MistakeExplanationProps {
  position: MinedPosition;
  engine: Engine | null;
}

/** Finds how the opponent punishes the move that was played in the game. */
function useRefutation(position: MinedPosition, engine: Engine | null): string[] {
  const [pv, setPv] = useState<string[]>([]);
  useEffect(() => {
    const after = applyUci(position.fen, position.playedUci);
    if (!engine || !after || terminalScore(after.fen)) return;
    let alive = true;
    engine
      .search(after.fen, { depth: SCAN_DEPTH, multipv: 1 })
      .then((res) => {
        if (alive) setPv(res.lines[0]?.pv ?? []);
      })
      .catch(() => {
        /* the explanation still works without the refutation */
      });
    return () => {
      alive = false;
    };
  }, [engine, position]);
  return pv;
}

type CoachState = { status: 'idle' } | { status: 'loading'; text: string } | { status: 'done'; text: string } | { status: 'error'; message: string };

function coachQuestion(p: MinedPosition): string {
  const before = formatScore(scoreFor(p.scoreBefore, p.playerColor));
  return (
    `In this position I played ${p.playedSan}, but the engine prefers ${p.bestSan} (evaluation ${before} for me before the move). ` +
    'Explain in a few short paragraphs why my move was a mistake and what idea I missed.'
  );
}

/** Locally generated explanation, with an optional streamed answer from the AI coach. */
export function MistakeExplanation({ position, engine }: MistakeExplanationProps) {
  const refutation = useRefutation(position, engine);
  const paragraphs = useMemo(() => explainMistake(position, refutation), [position, refutation]);
  const token = useAuthStore((s) => s.token);
  const [coach, setCoach] = useState<CoachState>({ status: 'idle' });
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const ask = () => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setCoach({ status: 'loading', text: '' });
    streamCoach({
      fen: position.fen,
      question: coachQuestion(position),
      token,
      signal: controller.signal,
      onText: (text) => setCoach({ status: 'loading', text }),
    })
      .then(() => setCoach((c) => (c.status === 'loading' ? { status: 'done', text: c.text } : c)))
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setCoach({ status: 'error', message: e instanceof Error ? e.message : 'The coach is unavailable.' });
      });
  };

  return (
    <div className="border-t border-ink-line pt-5">
      <span className="eyebrow">What happened</span>
      <div className="mt-3 flex flex-col gap-3 text-[14px] leading-relaxed text-bone-dim">
        {paragraphs.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </div>

      <div className="mt-6" aria-live="polite">
        {coach.status === 'idle' && (
          <Button size="sm" variant="secondary" icon={<Sparkles size={13} strokeWidth={1.75} />} onClick={ask}>
            Ask coach
          </Button>
        )}
        {coach.status === 'loading' && coach.text === '' && (
          <p className="flex items-center gap-2 text-[13px] text-bone-faint">
            <Loader2 size={13} strokeWidth={1.75} className="animate-spin" /> The coach is thinking…
          </p>
        )}
        {(coach.status === 'loading' || coach.status === 'done') && coach.text !== '' && (
          <div className="border-l border-primary/50 pl-4">
            <span className="eyebrow">Coach</span>
            <p className="mt-2 whitespace-pre-wrap text-[14px] leading-relaxed text-bone-dim">{coach.text}</p>
          </div>
        )}
        {coach.status === 'error' && (
          <p className="text-[13px] text-bone-faint">
            <span className="text-warn">{coach.message}</span>{' '}
            <button type="button" onClick={ask} className="text-bone underline underline-offset-4 hover:text-primary">
              Try again
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
