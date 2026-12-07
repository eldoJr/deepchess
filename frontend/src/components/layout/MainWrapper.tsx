'use client';

import { motion } from 'framer-motion';
import { useUIStore } from '@/store/uiStore';
import { SPRING_UI } from '@/lib/motion';

export const RAIL_COLLAPSED = 72;
export const RAIL_EXPANDED = 264;

export function MainWrapper({ children }: { children: React.ReactNode }) {
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  return (
    <motion.div
      className="flex min-h-screen flex-col"
      initial={false}
      animate={{ paddingLeft: collapsed ? RAIL_COLLAPSED : RAIL_EXPANDED }}
      transition={SPRING_UI}
    >
      {children}
    </motion.div>
  );
}
