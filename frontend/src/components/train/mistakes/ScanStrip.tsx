'use client';
import { Pause, Play } from 'lucide-react';
import { Button, Meter } from '@/components/ui';
import type { MistakeBank } from '@/hooks/useMistakeBank';

interface ScanStripProps {
  bank: Pick<MistakeBank, 'scan' | 'pause' | 'resume'>;
  /** `hero` is the large first-scan treatment shown instead of an empty page. */
  variant?: 'inline' | 'hero';
}

function headline(status: MistakeBank['scan']['status']): string {
  if (status === 'booting') return 'Warming up the engine';
  if (status === 'paused') return 'Scan paused';
  return 'Scanning your games';
}

/** Live progress of the background mistake scan. Renders nothing once everything is scanned. */
export function ScanStrip({ bank, variant = 'inline' }: ScanStripProps) {
  const { scan, pause, resume } = bank;
  if (scan.status === 'complete') return null;
  const value = scan.total > 0 ? (scan.done + scan.currentFraction) / scan.total : 0;
  const hero = variant === 'hero';
  return (
    <div className={hero ? 'border-y border-ink-line py-14' : 'mb-10 border-b border-ink-line pb-5'} role="status" aria-live="polite">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <span className="eyebrow">{headline(scan.status)}</span>
          {hero ? (
            <p className="display mt-3 text-[44px] text-bone">
              <span className="tnum font-mono text-primary">{scan.done}</span>
              <span className="display-serif text-bone-dim"> of </span>
              <span className="tnum font-mono">{scan.total}</span>
              <span className="display-serif text-bone-dim"> games read.</span>
            </p>
          ) : (
            <p className="tnum mt-1.5 font-mono text-[13px] text-bone-dim">
              {scan.done} / {scan.total} games
              {scan.current && <span className="text-bone-faint"> · vs {scan.current}</span>}
            </p>
          )}
          {hero && (
            <p className="mt-3 max-w-[56ch] text-[14px] leading-relaxed text-bone-faint">
              {scan.current ? `Checking every move of your game against ${scan.current}. ` : ''}
              The engine runs in your browser, so nothing leaves this device. Results appear as soon as the first game is done.
            </p>
          )}
        </div>
        {scan.status === 'paused' ? (
          <Button size="sm" variant="secondary" icon={<Play size={13} strokeWidth={1.75} />} onClick={resume}>
            Resume
          </Button>
        ) : scan.status === 'scanning' ? (
          <Button size="sm" variant="ghost" icon={<Pause size={13} strokeWidth={1.75} />} onClick={pause}>
            Pause scan
          </Button>
        ) : null}
      </div>
      <Meter value={value} label="Games scanned" className={hero ? 'mt-8' : 'mt-4'} />
    </div>
  );
}
