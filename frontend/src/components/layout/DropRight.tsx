'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { EASE_EXPO, STAGGER } from '@/lib/motion';

export interface DropItem {
  href: string;
  icon: React.ElementType;
  label: string;
  desc: string;
  tag?: string;
}

export interface DropSection {
  heading: string;
  items: DropItem[];
}

interface Props {
  collapsed: boolean;
  triggerIcon: React.ElementType;
  triggerLabel: string;
  triggerHref: string;
  panelTitle: string;
  sections: DropSection[];
  /** Left offset (px) of the flyout, i.e. the current rail width. */
  railWidth: number;
  /** Phone: the flyout covers the drawer instead of sitting beside the rail. */
  overlay?: boolean;
}

const PANEL_WIDTH = 360;

export function DropRight({
  collapsed,
  triggerIcon: TriggerIcon,
  triggerLabel,
  triggerHref,
  panelTitle,
  sections,
  railWidth,
  overlay = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [top, setTop] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const active = pathname.startsWith(triggerHref);
  const totalItems = sections.reduce((a, s) => a + s.items.length, 0);
  const estimatedH = 60 + sections.length * 36 + totalItems * 76;

  const toggle = useCallback(() => {
    if (!open && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const maxTop = window.innerHeight - estimatedH - 8;
      setTop(Math.min(rect.top, Math.max(8, maxTop)));
    }
    setOpen((v) => !v);
  }, [open, estimatedH]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const lit = active || open;
  let itemIndex = 0;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="menu"
        title={collapsed ? triggerLabel : undefined}
        className={`group relative flex h-12 w-full items-center transition-colors duration-400 ease-expo ${
          collapsed ? 'justify-center' : 'gap-4 px-6'
        } ${lit ? 'text-bone' : 'text-bone-faint hover:text-bone'}`}
      >
        {lit && (
          <motion.span
            layoutId="rail-indicator"
            className="absolute left-0 top-2.5 bottom-2.5 w-[2px] bg-primary"
            transition={{ type: 'spring', stiffness: 500, damping: 40 }}
          />
        )}
        <TriggerIcon size={19} strokeWidth={1.5} className="shrink-0" />
        {!collapsed && (
          <>
            <span className="flex-1 text-left text-[15px] font-medium tracking-tight">{triggerLabel}</span>
            <ChevronRight
              size={14}
              strokeWidth={1.5}
              className={`shrink-0 transition-transform duration-400 ease-expo ${open ? 'rotate-90 text-primary' : 'text-bone-faint'}`}
            />
          </>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            className="fixed z-[60] border border-ink-line-strong bg-ink-raised shadow-[0_24px_60px_-12px_rgba(0,0,0,0.7)]"
            style={{
              ...(overlay ? { left: 8, right: 8 } : { left: railWidth + 8, width: PANEL_WIDTH }),
              top,
              maxHeight: 'calc(100dvh - 16px)',
              overflowY: 'auto',
              transformOrigin: 'left top',
            }}
            initial={{ opacity: 0, x: -8, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -4, scale: 0.99, transition: { duration: 0.16, ease: EASE_EXPO } }}
            transition={{ duration: 0.5, ease: EASE_EXPO }}
          >
            <div className="flex items-baseline justify-between border-b border-ink-line px-5 py-4">
              <span className="display text-[22px] text-bone">{panelTitle}</span>
              <span className="eyebrow tnum">{String(totalItems).padStart(2, '0')}</span>
            </div>
            <div className="p-2">
              {sections.map((section) => (
                <div key={section.heading}>
                  <p className="eyebrow px-3 pb-1.5 pt-3">{section.heading}</p>
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href;
                    const i = itemIndex++;
                    return (
                      <motion.div
                        key={item.href}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5, ease: EASE_EXPO, delay: 0.04 + i * STAGGER }}
                      >
                        <Link
                          href={item.href}
                          role="menuitem"
                          onClick={() => setOpen(false)}
                          className={`group/item flex items-start gap-3.5 px-3 py-3 transition-colors duration-400 ease-expo ${
                            isActive ? 'bg-surface-hover text-bone' : 'text-bone-dim hover:bg-surface-hover hover:text-bone'
                          }`}
                        >
                          <Icon
                            size={17}
                            strokeWidth={1.5}
                            className={`mt-0.5 shrink-0 transition-colors duration-400 ${isActive ? 'text-primary' : 'text-bone-faint group-hover/item:text-primary'}`}
                          />
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="flex items-center gap-2">
                              <span className="text-[14.5px] font-medium leading-tight tracking-tight">{item.label}</span>
                              {item.tag && (
                                <span className="font-mono text-[9.5px] font-medium uppercase leading-none tracking-label text-primary">
                                  {item.tag}
                                </span>
                              )}
                            </span>
                            <span className="mt-1 text-[12.5px] leading-snug text-bone-faint">{item.desc}</span>
                          </span>
                        </Link>
                      </motion.div>
                    );
                  })}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
