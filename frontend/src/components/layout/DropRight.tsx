'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';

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
}

export function DropRight({
  collapsed,
  triggerIcon: TriggerIcon,
  triggerLabel,
  triggerHref,
  panelTitle,
  sections,
}: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const active = pathname.startsWith(triggerHref);
  const totalItems = sections.reduce((a, s) => a + s.items.length, 0);

  useEffect(() => {
    function onOut(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', onOut);
    return () => document.removeEventListener('mousedown', onOut);
  }, [open]);

  // Estimate panel height for viewport clamping
  const estimatedH = 48 + sections.length * 28 + totalItems * 64;

  return (
    <div ref={ref} className="relative">
      {/* Trigger */}
      <button
        onClick={() => setOpen((v) => !v)}
        title={collapsed ? triggerLabel : undefined}
        className={`relative w-full flex items-center h-9 transition-all group ${
          collapsed ? 'justify-center px-0' : 'gap-3 px-3'
        } ${
          active || open
            ? 'text-[#e8400c] bg-[#1a0a06]'
            : 'text-zinc-500 hover:text-zinc-100 hover:bg-[#161616]'
        }`}
      >
        {(active || open) && (
          <span className="absolute left-0 top-0 h-full w-0.5 bg-[#e8400c]" />
        )}
        <TriggerIcon size={15} strokeWidth={active || open ? 2 : 1.75} className="shrink-0" />
        {!collapsed && (
          <>
            <span className="text-xs font-medium flex-1 text-left">{triggerLabel}</span>
            <ChevronRight
              size={11}
              strokeWidth={2}
              className={`shrink-0 transition-transform duration-150 ${
                open ? 'rotate-90 text-[#e8400c]' : 'text-zinc-700'
              }`}
            />
          </>
        )}
      </button>

      {/* Flyout */}
      {open && (
        <div
          className="fixed z-[60] w-72 bg-[#0f0f0f] border border-[#222] shadow-2xl shadow-black/60 rounded-lg overflow-hidden"
          style={{
            left: collapsed ? '3.75rem' : '13.25rem',
            top: (() => {
              if (!ref.current) return 0;
              const rect = ref.current.getBoundingClientRect();
              const maxTop = window.innerHeight - estimatedH - 8;
              return Math.min(rect.top, Math.max(8, maxTop));
            })(),
          }}
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-[#1a1a1a] flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              {panelTitle}
            </span>
            <span className="text-[9px] text-zinc-700 font-mono">{totalItems} modules</span>
          </div>

          <div className="p-2">
            {sections.map((section, si) => (
              <div key={si} className={si > 0 ? 'mt-1' : ''}>
                <p className="px-2 pt-2 pb-1 text-[9px] font-bold uppercase tracking-widest text-zinc-700">
                  {section.heading}
                </p>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={`flex items-start gap-3 px-3 py-2.5 rounded-md transition-all group ${
                        isActive
                          ? 'bg-[#1a0a06] text-[#e8400c]'
                          : 'text-zinc-400 hover:bg-[#161616] hover:text-zinc-100'
                      }`}
                    >
                      <div
                        className={`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          isActive ? 'bg-[#e8400c]/15' : 'bg-[#1a1a1a] group-hover:bg-[#222]'
                        }`}
                      >
                        <Icon
                          size={13}
                          strokeWidth={1.75}
                          className={isActive ? 'text-[#e8400c]' : ''}
                        />
                      </div>
                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold leading-tight">{item.label}</span>
                          {item.tag && (
                            <span className="text-[8px] font-bold uppercase tracking-wider px-1 py-px rounded bg-[#e8400c]/15 text-[#e8400c] leading-none">
                              {item.tag}
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-[10px] leading-snug mt-0.5 ${
                            isActive ? 'text-[#a83008]' : 'text-zinc-600'
                          }`}
                        >
                          {item.desc}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
