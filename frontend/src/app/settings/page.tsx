'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Monitor, Moon, Sun } from 'lucide-react';
import { Page, PageHeader, Reveal, Toggle } from '@/components/ui';
import { ResponsiveBoard } from '@/components/board/ResponsiveBoard';
import { BOARD_THEMES, useTheme, type ThemeMode } from '@/context/ThemeContext';
import { applyUci } from '@/lib/chess';
import { EASE_EXPO } from '@/lib/motion';

const MODES: readonly { value: ThemeMode; label: string; icon: typeof Sun; note: string }[] = [
  { value: 'dark', label: 'Dark', icon: Moon, note: 'Warm ink, made for long sessions.' },
  { value: 'light', label: 'Light', icon: Sun, note: 'Paper tones for daylight.' },
  { value: 'system', label: 'System', icon: Monitor, note: 'Follows your OS setting.' },
];

/** A short loop so the preview shows piece motion in the chosen palette. */
const PREVIEW_LINE = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5c6', 'd7c6'];
const PREVIEW_START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function usePreviewLoop() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = window.setTimeout(() => setStep((s) => (s + 1) % (PREVIEW_LINE.length + 2)), step === 0 ? 1400 : 1100);
    return () => window.clearTimeout(id);
  }, [step]);
  let fen = PREVIEW_START;
  let last: [string, string] | null = null;
  for (const uci of PREVIEW_LINE.slice(0, Math.min(step, PREVIEW_LINE.length))) {
    const m = applyUci(fen, uci);
    if (!m) break;
    fen = m.fen;
    last = [m.from, m.to];
  }
  return { fen, last };
}

export default function SettingsPage() {
  const theme = useTheme();
  const preview = usePreviewLoop();

  return (
    <Page width="wide">
      <PageHeader eyebrow="Preferences" title="Make it" accent="yours." description="Appearance and board settings are saved on this device and applied instantly across tabs." />

      <div className="grid items-start gap-16 xl:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
        <div className="flex flex-col gap-16">
          {/* Appearance */}
          <Reveal index={3}>
            <h2 className="eyebrow mb-4">Appearance</h2>
            <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-px bg-ink-line">
              {MODES.map(({ value, label, icon: Icon, note }) => {
                const on = theme.mode === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => theme.setMode(value)}
                    className="group relative flex flex-col items-start gap-6 bg-ink p-5 text-left transition-colors duration-400 ease-expo hover:bg-surface"
                  >
                    {on && (
                      <motion.span
                        layoutId="theme-mode"
                        className="absolute inset-0"
                        style={{ boxShadow: 'inset 0 0 0 1px rgb(var(--primary))' }}
                        transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                      />
                    )}
                    <Icon size={20} strokeWidth={1.25} className={on ? 'text-primary' : 'text-bone-faint group-hover:text-bone'} />
                    <span>
                      <span className="display block text-[24px] text-bone">{label}</span>
                      <span className="mt-1 block text-[13px] text-bone-faint">{note}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Reveal>

          {/* Board palette */}
          <Reveal index={4}>
            <h2 className="eyebrow mb-4">Board</h2>
            <div role="radiogroup" aria-label="Board palette" className="grid grid-cols-3 gap-px bg-ink-line sm:grid-cols-6">
              {BOARD_THEMES.map((b, i) => {
                const on = theme.board === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => theme.setBoard(b.id)}
                    className="group relative flex flex-col gap-3 bg-ink p-3 text-left transition-colors duration-400 ease-expo hover:bg-surface"
                  >
                    {on && (
                      <motion.span
                        layoutId="board-theme"
                        className="absolute inset-0"
                        style={{ boxShadow: 'inset 0 0 0 1px rgb(var(--primary))' }}
                        transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                      />
                    )}
                    <motion.span
                      className="grid aspect-square w-full grid-cols-2 grid-rows-2"
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.7, ease: EASE_EXPO, delay: 0.2 + i * 0.04 }}
                    >
                      <span style={{ background: b.light }} />
                      <span style={{ background: b.dark }} />
                      <span style={{ background: b.dark }} />
                      <span style={{ background: b.light }} />
                    </motion.span>
                    <span className={`text-[13px] font-medium tracking-tight ${on ? 'text-bone' : 'text-bone-dim'}`}>{b.label}</span>
                  </button>
                );
              })}
            </div>
          </Reveal>

          {/* Behaviour */}
          <Reveal index={5}>
            <h2 className="eyebrow mb-1">Play</h2>
            <Toggle
              id="pref-legal"
              label="Show legal moves"
              description="Dots and capture rings when a piece is selected."
              checked={theme.showLegalMoves}
              onChange={theme.setShowLegalMoves}
            />
            <Toggle
              id="pref-coords"
              label="Board coordinates"
              description="Rank and file labels along the edge."
              checked={theme.showCoordinates}
              onChange={theme.setShowCoordinates}
            />
            <Toggle
              id="pref-sound"
              label="Move sounds"
              description="Soft synthesized clicks for moves, captures and checks."
              checked={theme.sound}
              onChange={theme.setSound}
            />
            <div className="border-t border-ink-line" />
          </Reveal>
        </div>

        <Reveal index={3} className="xl:sticky xl:top-10">
          <ResponsiveBoard fen={preview.fen} orientation="white" movable="none" lastMove={preview.last} isInteractive={false} max={520} />
          <p className="display-serif mt-3 text-[16px] text-bone-dim">Live preview</p>
        </Reveal>
      </div>
    </Page>
  );
}
