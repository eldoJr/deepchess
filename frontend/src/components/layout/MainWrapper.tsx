'use client';

import { useUIStore } from '@/store/uiStore';

export function MainWrapper({ children }: { children: React.ReactNode }) {
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  return (
    <div
      className="min-h-screen flex flex-col transition-all duration-200"
      style={{ paddingLeft: collapsed ? '3.5rem' : '13rem' }}
    >
      {children}
    </div>
  );
}
