import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { OPENINGS, lineKey, type Opening } from '@/lib/openings';

export interface LineProgress {
  attempts: number;
  /** Runs finished without a single wrong move. */
  cleanRuns: number;
  /** Consecutive clean runs. Picks the review interval. */
  streak: number;
  mistakes: number;
  /** Epoch ms when the line is due again. */
  dueAt: number;
  lastSeen: number;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Review interval after a clean run, indexed by the new streak. */
const INTERVALS = [10 * MINUTE, DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY] as const;
/** Streak at which a line counts as mastered. */
export const MASTERED_STREAK = 3;

interface OpeningStore {
  progress: Record<string, LineProgress>;
  /** Records a finished run of one line. */
  record: (key: string, clean: boolean) => void;
  resetOpening: (openingId: string) => void;
}

export const useOpeningStore = create<OpeningStore>()(
  persist(
    (set) => ({
      progress: {},
      record: (key, clean) =>
        set((s) => {
          const now = Date.now();
          const prev = s.progress[key];
          const streak = clean ? (prev?.streak ?? 0) + 1 : 0;
          const next: LineProgress = {
            attempts: (prev?.attempts ?? 0) + 1,
            cleanRuns: (prev?.cleanRuns ?? 0) + (clean ? 1 : 0),
            streak,
            mistakes: (prev?.mistakes ?? 0) + (clean ? 0 : 1),
            dueAt: now + (clean ? INTERVALS[Math.min(streak, INTERVALS.length - 1)] : 2 * MINUTE),
            lastSeen: now,
          };
          return { progress: { ...s.progress, [key]: next } };
        }),
      resetOpening: (openingId) =>
        set((s) => ({
          progress: Object.fromEntries(Object.entries(s.progress).filter(([k]) => !k.startsWith(`${openingId}:`))),
        })),
    }),
    { name: 'deepchess-openings', version: 1 },
  ),
);

export interface OpeningSummary {
  /** 0..1 mastery across the lines of the opening. */
  mastery: number;
  due: number;
  seen: number;
  total: number;
}

export function summarizeOpening(o: Opening, progress: Record<string, LineProgress>, now = Date.now()): OpeningSummary {
  let score = 0;
  let due = 0;
  let seen = 0;
  o.lines.forEach((_, i) => {
    const p = progress[lineKey(o.id, i)];
    if (!p) {
      due += 1;
      return;
    }
    seen += 1;
    score += Math.min(p.streak, MASTERED_STREAK) / MASTERED_STREAK;
    if (p.dueAt <= now) due += 1;
  });
  return { mastery: o.lines.length ? score / o.lines.length : 0, due, seen, total: o.lines.length };
}

/** Line keys of every opening the user has started. Used by mixed review. */
export function learnedKeys(progress: Record<string, LineProgress>): string[] {
  return OPENINGS.flatMap((o) => o.lines.map((_, i) => lineKey(o.id, i))).filter((k) => progress[k] !== undefined);
}

/**
 * Chooses the next line: overdue lines first (most overdue wins), then unseen lines
 * in book order, then whichever line is due soonest. Avoids repeating `avoid` when possible.
 */
export function pickLine(
  keys: readonly string[],
  progress: Record<string, LineProgress>,
  now = Date.now(),
  avoid?: string,
): string | null {
  const pool = keys.length > 1 && avoid ? keys.filter((k) => k !== avoid) : keys;
  if (pool.length === 0) return null;
  const overdue = pool.filter((k) => progress[k] && progress[k].dueAt <= now).sort((a, b) => progress[a].dueAt - progress[b].dueAt);
  if (overdue.length > 0) return overdue[0];
  const unseen = pool.find((k) => !progress[k]);
  if (unseen) return unseen;
  return [...pool].sort((a, b) => progress[a].dueAt - progress[b].dueAt)[0];
}
