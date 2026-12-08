'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home, Swords, Dumbbell, BrainCircuit, Wrench,
  LogIn, LogOut, Flame,
  PanelLeftClose, PanelLeftOpen, Menu, X,
  // Play icons
  Bot, GraduationCap,
  // Train icons
  Target, RefreshCw, ShieldAlert, RotateCcw, TrendingUp,
  // Supercoach icons
  CalendarDays, FileBarChart2, MessageSquare,
  // Tools icons
  FileCog, LayoutPanelLeft, PenSquare, Cpu, Calculator, BookOpen, Library, Compass,
  // Utility
  Sun, Moon, Settings2,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import { useDashboard } from '@/hooks/useDashboard';
import { motion, AnimatePresence } from 'framer-motion';
import { DropRight, DropSection } from './DropRight';
import { useRail } from './MainWrapper';
import { SPRING_UI, EASE_EXPO } from '@/lib/motion';

// ── Flyout configs ────────────────────────────────────────────────────────────

const PLAY_SECTIONS: DropSection[] = [
  {
    heading: 'Game Modes',
    items: [
      { href: '/play',       icon: Bot,           label: 'Play vs Bot',   desc: '10 AI opponents from 100 to 3200 Elo. Pick your challenge.' },
      { href: '/play/coach', icon: GraduationCap, label: 'Play vs Coach', desc: 'Play with real-time move coaching. Every decision explained.', tag: 'NEW' },
    ],
  },
];

const TRAIN_SECTIONS: DropSection[] = [
  {
    heading: 'Tactics',
    items: [
      { href: '/train/puzzles',    icon: Target,    label: 'Puzzles',    desc: 'Curated puzzles, unlimited. Elo-tracked. Global leaderboard.' },
      { href: '/train/woodpecker', icon: RefreshCw, label: 'Woodpecker', desc: 'Spaced-repetition cycles. Retrain every miss.' },
    ],
  },
  {
    heading: 'Blunders',
    items: [
      { href: '/train/blunder-shield',   icon: ShieldAlert, label: 'Blunder Shield',   desc: 'Spot the blunder before it costs you. Trained on your losses.' },
      { href: '/train/blunder-training', icon: RotateCcw,   label: 'Blunder Training', desc: 'Replay every mistake with the coach in your ear.' },
    ],
  },
  {
    heading: 'Technique',
    items: [
      { href: '/train/conversion', icon: TrendingUp, label: 'Conversion Trainer', desc: "Won the position, lost the game? Drill the moments you let it slip." },
      { href: '/train/openings',   icon: BookOpen,   label: 'Opening Trainer',    desc: 'Drill a repertoire move by move until it is automatic.', tag: 'NEW' },
    ],
  },
];

const SUPERCOACH_SECTIONS: DropSection[] = [
  {
    heading: 'Overview',
    items: [
      { href: '/supercoach/today',  icon: CalendarDays,   label: 'Today',  desc: "Yesterday's games scored against your 30 day baseline." },
      { href: '/supercoach/report', icon: FileBarChart2,  label: 'Report', desc: 'Five-section deep dive. Blunders, discipline, tactics, conversion, preparation.' },
      { href: '/supercoach/chat',   icon: MessageSquare,  label: 'Chat',   desc: 'Metrics coach over your data. Ask anything.', tag: 'BETA' },
    ],
  },
];

const TOOLS_SECTIONS: DropSection[] = [
  {
    heading: 'Analysis',
    items: [
      { href: '/analysis',        icon: LayoutPanelLeft, label: 'Analysis Board',  desc: 'Free analysis board with engine evaluation.' },
      { href: '/import',          icon: FileCog,         label: 'Game Review',     desc: 'Import a game and walk it move by move with the engine.' },
      { href: '/tools/editor',    icon: PenSquare,       label: 'Board Editor',    desc: 'Drag-and-drop position editor. Export FEN/PGN.' },
      { href: '/tools/next-move', icon: Cpu,             label: 'Next Move',       desc: 'Engine-best continuation from any FEN.' },
      { href: '/tools/elo',       icon: Calculator,      label: 'Elo Calculator',  desc: 'Estimate rating change from any result.' },
    ],
  },
  {
    heading: 'Library',
    items: [
      { href: '/dashboard', icon: Library, label: 'My Games',          desc: 'Every game you played or imported, ready for review.' },
      { href: '/openings',  icon: Compass, label: 'Opening Explorer',  desc: 'Browse main lines and study them on the board.' },
    ],
  },
];

// ── NavItem ───────────────────────────────────────────────────────────────────

function NavItem({ href, label, icon: Icon, collapsed }: {
  href: string; label: string; icon: React.ElementType; collapsed: boolean;
}) {
  const pathname = usePathname();
  const active = pathname === href || (href !== '/' && pathname.startsWith(href));
  return (
    <Link
      href={href}
      title={collapsed ? label : undefined}
      className={`relative flex h-12 items-center transition-colors duration-400 ease-expo ${
        collapsed ? 'justify-center' : 'gap-4 px-6'
      } ${active ? 'text-bone' : 'text-bone-faint hover:text-bone'}`}
    >
      {active && (
        <motion.span
          layoutId="rail-indicator"
          className="absolute left-0 top-2.5 bottom-2.5 w-[2px] bg-primary"
          transition={{ type: 'spring', stiffness: 500, damping: 40 }}
        />
      )}
      <Icon size={19} strokeWidth={1.5} className="shrink-0" />
      {!collapsed && <span className="truncate text-[15px] font-medium tracking-tight">{label}</span>}
    </Link>
  );
}

// ── Streak ────────────────────────────────────────────────────────────────────

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function Streak({ streak, days }: { streak: number; days: boolean[] }) {
  return (
    <div className="mx-6 mb-4 border-t border-ink-line pt-4">
      <div className="mb-2 flex items-baseline justify-between">
        <span className="eyebrow flex items-center gap-1.5">
          <Flame size={13} strokeWidth={1.5} className="text-primary" />
          Streak
        </span>
        <span className="tnum font-mono text-[14px] text-bone">{String(streak).padStart(2, '0')}</span>
      </div>
      <div className="flex items-end justify-between gap-1">
        {DAYS.map((d, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1">
            <motion.span
              className={`block w-full origin-bottom ${days[i] ? 'bg-primary' : 'bg-ink-line-strong'}`}
              style={{ height: 22 }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: days[i] ? 1 : 0.3 }}
              transition={{ duration: 0.8, ease: EASE_EXPO, delay: i * 0.04 }}
            />
            <span className="font-mono text-[10px] text-bone-faint">{d}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Rail tools (collapse · theme · settings) ─────────────────────────────────

function RailTools({ collapsed, canToggle, onToggleRail }: { collapsed: boolean; canToggle: boolean; onToggleRail: () => void }) {
  const { resolved, toggle } = useTheme();
  const pathname = usePathname();
  const settingsActive = pathname.startsWith('/settings');
  const btn =
    'relative flex h-12 items-center justify-center text-bone-faint transition-colors duration-400 ease-expo hover:bg-surface-hover hover:text-bone';
  const isDark = resolved === 'dark';

  return (
    <div className={`grid border-t border-ink-line ${collapsed ? 'grid-cols-1' : canToggle ? 'grid-cols-3 divide-x divide-ink-line' : 'grid-cols-2 divide-x divide-ink-line'}`}>
      {canToggle && (
        <button
          type="button"
          onClick={onToggleRail}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand' : 'Collapse'}
          className={btn}
        >
          {collapsed ? <PanelLeftOpen size={18} strokeWidth={1.5} /> : <PanelLeftClose size={18} strokeWidth={1.5} />}
        </button>
      )}
      <button
        type="button"
        onClick={toggle}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        title={isDark ? 'Light theme' : 'Dark theme'}
        className={`${btn} overflow-hidden ${collapsed && canToggle ? 'border-t border-ink-line' : ''}`}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={resolved}
            initial={{ y: 18, rotate: -60, opacity: 0 }}
            animate={{ y: 0, rotate: 0, opacity: 1 }}
            exit={{ y: -18, rotate: 60, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="flex"
          >
            {isDark ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
          </motion.span>
        </AnimatePresence>
      </button>
      <Link
        href="/settings"
        aria-label="Settings"
        title="Settings"
        aria-current={settingsActive ? 'page' : undefined}
        className={`${btn} ${settingsActive ? 'text-primary' : ''} ${collapsed ? 'border-t border-ink-line' : ''}`}
      >
        <Settings2 size={18} strokeWidth={1.5} />
      </Link>
    </div>
  );
}

// ── Sidebar ───────────────────────────────────────────────────────────────────

export function Sidebar() {
  const { user, clearAuth } = useAuthStore();
  const { toggleSidebar, mobileNavOpen, setMobileNavOpen } = useUIStore();
  const { drawer, collapsed, width, canToggle } = useRail();
  const pathname = usePathname();
  const { data } = useDashboard();
  const router = useRouter();
  const streak = data?.stats.streakCurrent ?? 0;
  const activeDays: boolean[] = data?.stats.streakDays ?? Array(7).fill(false);

  const open = drawer && mobileNavOpen;

  function logout() {
    clearAuth();
    router.push('/login');
  }

  // The drawer closes on navigation, on Escape, and when the screen grows past phone size.
  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname, drawer, setMobileNavOpen]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, setMobileNavOpen]);

  return (
    <>
      {drawer && (
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation"
          aria-expanded={open}
          className="fixed left-3 top-3 z-30 flex h-11 w-11 items-center justify-center border border-ink-line bg-ink text-bone-dim transition-colors duration-400 ease-expo hover:border-ink-line-strong hover:text-bone"
        >
          <Menu size={20} strokeWidth={1.5} />
        </button>
      )}
      {drawer && (
        <motion.div
          aria-hidden
          className="fixed inset-0 z-[35] bg-ink-sunken/70 backdrop-blur-[2px]"
          initial={false}
          animate={{ opacity: open ? 1 : 0, pointerEvents: open ? 'auto' : 'none' }}
          transition={{ duration: 0.3 }}
          onClick={() => setMobileNavOpen(false)}
        />
      )}
    <motion.aside
      aria-label="Primary"
      className="fixed left-0 top-0 z-40 flex h-dvh flex-col border-r border-ink-line bg-ink"
      initial={false}
      animate={
        drawer
          ? open
            ? { width, x: 0, visibility: 'visible' }
            : { width, x: -width, transitionEnd: { visibility: 'hidden' } }
          : { width, x: 0, visibility: 'visible' }
      }
      transition={SPRING_UI}
    >
      {drawer && (
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center text-bone-faint transition-colors duration-400 ease-expo hover:text-bone"
        >
          <X size={18} strokeWidth={1.5} />
        </button>
      )}
      <Link
        href="/"
        aria-label="DeepChess home"
        className={`flex h-[72px] shrink-0 items-center overflow-hidden border-b border-ink-line ${
          collapsed ? 'justify-center' : 'gap-3 px-6'
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={30} height={30} className="shrink-0" />
        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.span
              className="display whitespace-nowrap text-[22px] text-bone"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -6, transition: { duration: 0.1 } }}
              transition={{ duration: 0.5, ease: EASE_EXPO }}
            >
              deep<span className="display-serif text-primary">chess</span>
            </motion.span>
          )}
        </AnimatePresence>
      </Link>

      <div className="border-b border-ink-line py-1.5">
        <NavItem href="/" label="Home" icon={Home} collapsed={collapsed} />
      </div>

      <nav className="flex-1 overflow-y-auto py-1.5">
        {!collapsed && <span className="eyebrow block px-6 pb-2 pt-3">Menu</span>}
        <DropRight railWidth={width} overlay={drawer} collapsed={collapsed} triggerIcon={Swords} triggerLabel="Play" triggerHref="/play" panelTitle="Play" sections={PLAY_SECTIONS} />
        <DropRight railWidth={width} overlay={drawer} collapsed={collapsed} triggerIcon={Dumbbell} triggerLabel="Train" triggerHref="/train" panelTitle="Training" sections={TRAIN_SECTIONS} />
        <DropRight railWidth={width} overlay={drawer} collapsed={collapsed} triggerIcon={BrainCircuit} triggerLabel="Supercoach" triggerHref="/supercoach" panelTitle="Supercoach" sections={SUPERCOACH_SECTIONS} />
        <DropRight railWidth={width} overlay={drawer} collapsed={collapsed} triggerIcon={Wrench} triggerLabel="Tools" triggerHref="/tools" panelTitle="Tools" sections={TOOLS_SECTIONS} />
      </nav>

      <div className="shrink-0">
        {!collapsed && <Streak streak={streak} days={activeDays} />}

        <RailTools collapsed={collapsed} canToggle={canToggle} onToggleRail={toggleSidebar} />
        <div className="border-t border-ink-line">
          {user ? (
            <button
              onClick={logout}
              title={collapsed ? `Sign out ${user.username}` : undefined}
              className={`group flex h-16 w-full items-center text-bone-dim transition-colors duration-400 ease-expo hover:text-bone ${
                collapsed ? 'justify-center' : 'gap-3.5 px-6'
              }`}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-ink-line-strong font-mono text-[13px] font-medium uppercase text-bone transition-colors duration-400 group-hover:border-primary group-hover:text-primary">
                {user.username[0]}
              </span>
              {!collapsed && (
                <>
                  <span className="flex-1 truncate text-left text-[15px] font-medium tracking-tight">{user.username}</span>
                  <LogOut size={15} strokeWidth={1.5} className="shrink-0 text-bone-faint opacity-0 transition-opacity duration-400 group-hover:opacity-100" />
                </>
              )}
            </button>
          ) : (
            <Link
              href="/login"
              title={collapsed ? 'Sign in' : undefined}
              className={`flex h-16 items-center text-bone-faint transition-colors duration-400 ease-expo hover:text-bone ${
                collapsed ? 'justify-center' : 'gap-4 px-6'
              }`}
            >
              <LogIn size={19} strokeWidth={1.5} className="shrink-0" />
              {!collapsed && <span className="text-[15px] font-medium tracking-tight">Sign in</span>}
            </Link>
          )}
        </div>
      </div>
    </motion.aside>
    </>
  );
}
