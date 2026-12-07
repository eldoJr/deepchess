import type { Transition } from 'framer-motion';

/** Weighted expo-out curve used for every UI transition. */
export const EASE_EXPO = [0.16, 1, 0.3, 1] as const;

/** Soft spring for layout-ish UI movement (panels, indicators). */
export const SPRING_UI: Transition = { type: 'spring', stiffness: 420, damping: 38, mass: 0.7 };

/** Weighted spring for chess pieces: fast departure, small settle. */
export const SPRING_PIECE: Transition = { type: 'spring', stiffness: 520, damping: 34, mass: 0.8 };

/** Dropped piece settling into its square: fast and critically damped (no overshoot). */
export const SPRING_DROP: Transition = { type: 'spring', stiffness: 900, damping: 60, mass: 0.6 };

/** Spring used for indicators that snap between squares. */
export const SPRING_SNAP: Transition = { type: 'spring', stiffness: 700, damping: 40, mass: 0.6 };

export const TWEEN_EXPO = (duration = 0.6): Transition => ({ duration, ease: EASE_EXPO });

export const STAGGER = 0.045;
