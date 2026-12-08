'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { EASE_EXPO } from '@/lib/motion';
import { apiClient } from '@/lib/api/client';
import type { Bot } from '@/types';
import { BOTS, ratingLabel } from '@/lib/bots';
import { TIME_CONTROLS, timeControlById } from '@/hooks/useGameClock';

// ── Data ──────────────────────────────────────────────────────────────────────






// ── Ladder row ────────────────────────────────────────────────────────────────

function LadderRow({ bot, index, selected, onSelect }: {
  bot: Bot; index: number; selected: boolean; onSelect: () => void;
}) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: EASE_EXPO, delay: 0.05 + index * 0.04 }}
    >
      <button
        onClick={onSelect}
        aria-pressed={selected}
        className="group relative grid w-full grid-cols-[28px_minmax(0,1fr)_auto] items-baseline gap-4 border-t border-ink-line py-4 pr-2 text-left"
      >
        {selected && (
          <motion.span
            layoutId="ladder-selected"
            className="absolute inset-0 bg-surface"
            style={{ boxShadow: `inset 2px 0 0 ${bot.color}` }}
            transition={{ type: 'spring', stiffness: 460, damping: 40 }}
          />
        )}
        <span className="tnum relative font-mono text-[10px] text-bone-faint">{String(index + 1).padStart(2, '0')}</span>
        <span className="relative flex min-w-0 flex-col gap-1 transition-transform duration-600 ease-expo group-hover:translate-x-1.5">
          <span className="flex items-baseline gap-3">
            <span className="display text-[24px] text-bone">{bot.name}</span>
            <span className="eyebrow">{ratingLabel(bot.rating)}</span>
          </span>
          <span className="truncate text-[12px] text-bone-faint">{bot.description}</span>
        </span>
        <span className="relative flex flex-col items-end gap-2">
          <span className="display tnum text-[28px]" style={{ color: selected ? bot.color : undefined }}>
            <span className={selected ? '' : 'text-bone-dim transition-colors duration-400 group-hover:text-bone'}>{bot.rating}</span>
          </span>
          <span className="block h-px w-24 bg-ink-line-strong">
            <span
              className="block h-px origin-left transition-transform duration-600 ease-expo"
              style={{ background: bot.color, transform: `scaleX(${bot.rating / 3200})` }}
            />
          </span>
        </span>
      </button>
    </motion.li>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

export function BotGrid() {
  const router = useRouter();
  const [selected, setSelected] = useState<Bot | null>(null);
  const [playerColor, setPlayerColor] = useState<'white' | 'black' | 'random'>('white');
  const searchParams = useSearchParams();
  const [tc, setTc] = useState(() => timeControlById(searchParams.get('tc'), timeControlById('3+2')));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function startGame() {
    if (!selected) return;
    setLoading(true);
    setError('');
    const color = playerColor === 'random' ? (Math.random() > 0.5 ? 'white' : 'black') : playerColor;
    try {
      const game = await apiClient.post<{ id: string }>('/bots/games', { botId: selected.id, playerColor: color });
      if (!game?.id) throw new Error('No game ID returned');
      router.push(`/play/${game.id}?tc=${encodeURIComponent(tc.id)}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start game');
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col lg:h-screen">
      <header className="shrink-0 border-b border-ink-line px-10 pb-6 pt-8">
        <motion.span
          className="eyebrow"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, ease: EASE_EXPO }}
        >
          Play &mdash; versus engine
        </motion.span>
        <motion.h1
          className="display mt-3 text-[clamp(36px,4.6vw,64px)] text-bone"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE_EXPO, delay: 0.05 }}
        >
          Choose your <span className="display-serif text-primary">opponent</span>
        </motion.h1>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* ── Ladder ── */}
        <div className="min-w-0 flex-1 overflow-y-auto px-10 py-6">
          <div className="mb-7">
            <span className="eyebrow">Time control</span>
            <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Time control">
              {TIME_CONTROLS.map((t) => {
                const on = tc.id === t.id;
                return (
                  <button
                    key={t.id}
                    role="radio"
                    aria-checked={on}
                    onClick={() => setTc(t)}
                    className={`relative px-3 py-1.5 font-mono text-[11px] transition-colors duration-400 ease-expo ${
                      on ? 'text-ink' : 'text-bone-faint hover:text-bone'
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="tc-pill"
                        className="absolute inset-0 bg-bone"
                        transition={{ type: 'spring', stiffness: 520, damping: 40 }}
                      />
                    )}
                    {!on && <span className="absolute inset-0 border border-ink-line" />}
                    <span className="relative">{t.display}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <ul className="border-b border-ink-line">
            {BOTS.map((bot, i) => (
              <LadderRow key={bot.id} bot={bot} index={i} selected={selected?.id === bot.id} onSelect={() => setSelected(bot)} />
            ))}
          </ul>
        </div>

        {/* ── Match sheet ── */}
        <aside className="flex w-full shrink-0 flex-col border-t border-ink-line lg:w-[304px] lg:border-l lg:border-t-0">
          <AnimatePresence mode="wait" initial={false}>
            {selected ? (
              <motion.div
                key={selected.id}
                className="flex flex-1 flex-col"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8, transition: { duration: 0.15 } }}
                transition={{ duration: 0.6, ease: EASE_EXPO }}
              >
                <div className="border-b border-ink-line p-6">
                  <span className="eyebrow">Match sheet</span>
                  <p className="display mt-3 text-[40px]" style={{ color: selected.color }}>
                    {selected.name}
                  </p>
                  <p className="display-serif mt-1 text-[16px] leading-snug text-bone-dim">{selected.personality}</p>
                  <dl className="mt-6 grid grid-cols-3 divide-x divide-ink-line border-y border-ink-line py-3">
                    {[
                      ['Depth', String(selected.depth)],
                      ['Skill', `${selected.skillLevel}/20`],
                      ['Style', selected.style],
                    ].map(([label, value]) => (
                      <div key={label} className="flex flex-col gap-1.5 px-3 first:pl-0">
                        <dt className="eyebrow">{label}</dt>
                        <dd className="tnum font-mono text-[11px] capitalize text-bone">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="border-b border-ink-line p-6">
                  <span className="eyebrow">Play as</span>
                  <div className="mt-3 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Colour">
                    {(['white', 'black', 'random'] as const).map((value) => {
                      const on = playerColor === value;
                      return (
                        <button
                          key={value}
                          role="radio"
                          aria-checked={on}
                          onClick={() => setPlayerColor(value)}
                          className={`relative flex h-14 flex-col items-center justify-center gap-1.5 border text-[10px] font-medium capitalize transition-colors duration-400 ease-expo ${
                            on ? 'border-primary text-bone' : 'border-ink-line text-bone-faint hover:border-ink-line-strong hover:text-bone'
                          }`}
                        >
                          <span
                            className="block h-3 w-3 border border-ink-line-strong"
                            style={{
                              background: value === 'white' ? 'rgb(var(--bone))' : value === 'black' ? 'rgb(var(--ink))' : 'linear-gradient(135deg, #ece8df 50%, #0b0b0a 50%)',
                            }}
                          />
                          {value}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-baseline justify-between border-b border-ink-line px-6 py-4">
                  <span className="eyebrow">Clock</span>
                  <span className="tnum font-mono text-[12px] text-bone">
                    {tc.display} <span className="text-bone-faint">&middot; {tc.category}</span>
                  </span>
                </div>

                {error && (
                  <p role="alert" className="mx-6 mt-4 border border-red-900/60 px-3 py-2 text-[11px] text-red-400">
                    {error}
                  </p>
                )}

                <div className="mt-auto flex flex-col gap-1.5 p-6">
                  <button onClick={startGame} disabled={loading} className="btn btn-primary group h-11 text-[12px]">
                    {loading ? 'Starting…' : (
                      <>
                        Play {selected.name}
                        <ArrowRight size={13} strokeWidth={1.5} className="transition-transform duration-600 ease-expo group-hover:translate-x-1" />
                      </>
                    )}
                  </button>
                  <button onClick={() => setSelected(null)} className="btn h-8 text-[10px]">Cancel</button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                className="flex flex-1 flex-col justify-end gap-3 p-6"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: EASE_EXPO }}
              >
                <span className="eyebrow">Match sheet</span>
                <p className="display-serif text-[22px] leading-snug text-bone-faint">Select an opponent from the ladder to set the terms.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </aside>
      </div>
    </div>
  );
}
