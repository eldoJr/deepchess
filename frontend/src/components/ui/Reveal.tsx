'use client';

import { motion, type HTMLMotionProps } from 'framer-motion';
import { EASE_EXPO } from '@/lib/motion';

interface RevealProps extends HTMLMotionProps<'div'> {
  /** Position in the entrance sequence; each step adds 70ms. */
  index?: number;
  /** Vertical travel in px. */
  distance?: number;
}

/** Fades and lifts its children in on mount using the house curve. */
export function Reveal({ index = 0, distance = 18, children, ...rest }: RevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: distance }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, ease: EASE_EXPO, delay: 0.06 + index * 0.07 }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
