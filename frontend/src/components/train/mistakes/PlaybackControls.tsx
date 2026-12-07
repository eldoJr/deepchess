'use client';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui';
import { formatLine } from '@/lib/chess';
import type { LineStep } from '@/lib/training/line';

interface PlaybackControlsProps {
  startFen: string;
  steps: readonly LineStep[];
  /** Null while the board shows the user's own position. */
  index: number | null;
  playing: boolean;
  onPlayPause: () => void;
  onStep: (delta: 1 | -1) => void;
}

/** Transport for stepping through the engine's best line. */
export function PlaybackControls({ startFen, steps, index, playing, onPlayPause, onStep }: PlaybackControlsProps) {
  const sans = steps.flatMap((s) => (s.san ? [s.san] : []));
  const last = steps.length - 1;
  return (
    <div className="border-t border-ink-line pt-5">
      <span className="eyebrow">Best line</span>
      <p className="tnum mt-3 font-mono text-[13px] leading-relaxed text-bone-dim">{formatLine(startFen, sans)}</p>
      <div className="mt-4 flex items-center gap-1">
        <Button
          size="sm"
          variant="ghost"
          aria-label="Previous move"
          disabled={index === null || index <= 0}
          icon={<ChevronLeft size={15} strokeWidth={1.75} />}
          onClick={() => onStep(-1)}
        />
        <Button
          size="sm"
          variant="secondary"
          aria-label={playing ? 'Pause playback' : 'Play best line'}
          icon={playing ? <Pause size={13} strokeWidth={1.75} /> : <Play size={13} strokeWidth={1.75} />}
          onClick={onPlayPause}
        >
          {playing ? 'Pause' : index === null || index >= last ? 'Play line' : 'Resume'}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label="Next move"
          disabled={index !== null && index >= last}
          icon={<ChevronRight size={15} strokeWidth={1.75} />}
          onClick={() => onStep(1)}
        />
      </div>
    </div>
  );
}
