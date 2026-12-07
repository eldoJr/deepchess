import { safeChess } from '@/lib/chess';

export interface LineStep {
  fen: string;
  /** Null for the starting position. */
  san: string | null;
  lastMove: [string, string] | null;
}

/** Positions reached by playing `sans` from `fen`; step 0 is `fen` itself. */
export function lineSteps(fen: string, sans: readonly string[]): LineStep[] {
  const c = safeChess(fen);
  const steps: LineStep[] = [{ fen: c.fen(), san: null, lastMove: null }];
  for (const san of sans) {
    try {
      const m = c.move(san);
      steps.push({ fen: c.fen(), san: m.san, lastMove: [m.from, m.to] });
    } catch {
      break;
    }
  }
  return steps;
}
