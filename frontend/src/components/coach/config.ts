import type { Color } from '@/lib/chess';
import type { TimeControl } from '@/hooks/useGameClock';
import type { Bot } from '@/types';
import type { CoachLevel } from './review';

export interface CoachLevelMeta {
  value: CoachLevel;
  label: string;
  blurb: string;
}

export const COACH_LEVELS: readonly CoachLevelMeta[] = [
  { value: 'quiet', label: 'Quiet', blurb: 'No interruptions. Your moves are marked in the move list and nothing else.' },
  { value: 'guided', label: 'Guided', blurb: 'After each move the coach explains what it was and what was better.' },
  { value: 'strict', label: 'Strict', blurb: 'The coach stops you before the opponent replies if a move looks like a mistake.' },
];

/** A fully resolved game: colour is never "random" here. */
export interface GameSetup {
  bot: Bot;
  playerColor: Color;
  tc: TimeControl;
  level: CoachLevel;
}
