'use client';

import { motion } from 'framer-motion';
import { useUIStore } from '@/store/uiStore';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { SPRING_UI } from '@/lib/motion';

export const RAIL_COLLAPSED = 72;
export const RAIL_EXPANDED = 264;

export interface Rail {
  /** Phone: the sidebar is an off-canvas drawer and the page uses the full width. */
  drawer: boolean;
  /** Icons only. Forced on tablets so content keeps its room. */
  collapsed: boolean;
  /** Width of the sidebar itself. */
  width: number;
  /** Space the page reserves on the left. */
  inset: number;
  /** Whether the user may expand or collapse the rail (desktop only). */
  canToggle: boolean;
}

/** One source of truth for how the sidebar sits at the current screen size. */
export function useRail(): Rail {
  const persisted = useUIStore((s) => s.sidebarCollapsed);
  const drawer = useMediaQuery('(max-width: 639px)');
  const tablet = useMediaQuery('(max-width: 1023px)');
  const collapsed = drawer ? false : tablet ? true : persisted;
  const width = collapsed ? RAIL_COLLAPSED : RAIL_EXPANDED;
  return { drawer, collapsed, width, inset: drawer ? 0 : width, canToggle: !drawer && !tablet };
}

export function MainWrapper({ children }: { children: React.ReactNode }) {
  const { inset } = useRail();
  return (
    <motion.div className="flex min-h-dvh flex-col" initial={false} animate={{ paddingLeft: inset }} transition={SPRING_UI}>
      {children}
    </motion.div>
  );
}
