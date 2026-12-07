import type { Bot } from '@/types';

/** Bot roster. Colours are hex so they can take an alpha suffix (e.g. `${color}33`). */
export const BOTS: Bot[] = [
  { id: 'pawn',        name: 'Pawn',        rating: 100,  depth: 1,  skillLevel: 0,  personality: 'A complete beginner. Makes random moves and blunders freely.',            description: 'Perfect for absolute beginners learning piece movement.',  style: 'balanced',   color: '#6b7280' },
  { id: 'squire',      name: 'Squire',      rating: 400,  depth: 2,  skillLevel: 2,  personality: 'Knows basic rules but misses simple tactics.',                             description: 'Understands basic rules. Will hang pieces occasionally.',  style: 'balanced',   color: '#84cc16' },
  { id: 'knight',      name: 'Knight',      rating: 800,  depth: 3,  skillLevel: 5,  personality: 'Plays simple tactics but ignores strategy.',                               description: 'Avoids obvious blunders. Good for casual players.',        style: 'tactical',   color: '#22c55e' },
  { id: 'bishop',      name: 'Bishop',      rating: 1200, depth: 5,  skillLevel: 8,  personality: 'Solid club player. Understands basic strategy.',                           description: 'Club-level play. Handles tactics and basic plans.',        style: 'positional', color: '#3b82f6' },
  { id: 'rook',        name: 'Rook',        rating: 1600, depth: 8,  skillLevel: 11, personality: 'Aggressive attacker. Loves open files and rook lifts.',                    description: 'Strong amateur. Will punish tactical mistakes.',           style: 'aggressive', color: '#8b5cf6' },
  { id: 'castle',      name: 'Castle',      rating: 1800, depth: 10, skillLevel: 13, personality: 'Solid and defensive. Hard to beat in the endgame.',                        description: 'Advanced amateur. Excellent endgame technique.',           style: 'defensive',  color: '#f59e0b' },
  { id: 'queen',       name: 'Queen',       rating: 2000, depth: 12, skillLevel: 15, personality: 'Tactical genius. Finds combinations most players miss.',                   description: 'Expert level. Dangerous in sharp positions.',             style: 'tactical',   color: '#ef4444' },
  { id: 'grandmaster', name: 'Grandmaster', rating: 2400, depth: 15, skillLevel: 17, personality: 'Deep positional understanding. Squeezes every advantage.',                 description: 'Near-GM strength. Requires serious preparation.',         style: 'positional', color: '#ff5a1f' },
  { id: 'titan',       name: 'Titan',       rating: 2800, depth: 18, skillLevel: 19, personality: 'World-class strength. Plays near-perfect chess.',                          description: 'World champion level. Almost unbeatable.',                style: 'balanced',   color: '#dc2626' },
  { id: 'nemesis',     name: 'Nemesis',     rating: 3200, depth: 20, skillLevel: 20, personality: 'Maximum engine strength. No mercy. No mistakes.',                          description: 'Full Stockfish power. Purely for analysis.',              style: 'balanced',   color: '#991b1b' },
];

export const BOT_BY_ID: Readonly<Record<string, Bot>> = Object.fromEntries(BOTS.map((b) => [b.id, b]));

export type BotDifficulty = 'easy' | 'medium' | 'hard';

export function difficultyFromBot(bot: Bot | null): BotDifficulty {
  if (!bot) return 'medium';
  if (bot.skillLevel <= 5) return 'easy';
  if (bot.skillLevel <= 13) return 'medium';
  return 'hard';
}

export function ratingLabel(r: number): string {
  if (r < 500)  return 'Beginner';
  if (r < 1000) return 'Novice';
  if (r < 1400) return 'Intermediate';
  if (r < 1800) return 'Advanced';
  if (r < 2200) return 'Expert';
  if (r < 2500) return 'Master';
  if (r < 2900) return 'Grandmaster';
  return 'Super-GM';
}

export interface TimeControlOption {
  label: string;
  display: string;
  category: string;
}

export const TIME_CONTROL_OPTIONS: TimeControlOption[] = [
  { label: '1+0',  display: '1 min',    category: 'Bullet'  },
  { label: '2+1',  display: '2+1',      category: 'Bullet'  },
  { label: '3+0',  display: '3 min',    category: 'Blitz'   },
  { label: '3+2',  display: '3+2',      category: 'Blitz'   },
  { label: '5+0',  display: '5 min',    category: 'Blitz'   },
  { label: '10+0', display: '10 min',   category: 'Rapid'   },
  { label: '15+10',display: '15+10',    category: 'Rapid'   },
  { label: '30+0', display: '30 min',   category: 'Classical'},
  { label: '∞',    display: 'Unlimited',category: 'Custom'  },
];
