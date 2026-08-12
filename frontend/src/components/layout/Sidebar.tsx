'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home, Swords, Dumbbell, BrainCircuit, Wrench,
  LogIn, LogOut, Flame,
  ChevronLeft, ChevronRight,
  // Play icons
  Bot, GraduationCap,
  // Train icons
  Target, RefreshCw, ShieldAlert, RotateCcw, TrendingUp,
  // Supercoach icons
  CalendarDays, FileBarChart2, MessageSquare,
  // Tools icons
  FileCog, LayoutPanelLeft, PenSquare, Cpu, Calculator,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import { useDashboard } from '@/hooks/useDashboard';
import { DropRight, DropSection } from './DropRight';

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
    heading: 'Conversion',
    items: [
      { href: '/train/conversion', icon: TrendingUp, label: 'Conversion Trainer', desc: "Won the position, lost the game? Drill the moments you let it slip." },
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
      className={`relative flex items-center h-9 transition-all ${
        collapsed ? 'justify-center px-0' : 'gap-3 px-3'
      } ${
        active
          ? 'text-[#e8400c] bg-[#1a0a06]'
          : 'text-zinc-500 hover:text-zinc-100 hover:bg-[#161616]'
      }`}
    >
      {active && <span className="absolute left-0 top-0 h-full w-0.5 bg-[#e8400c]" />}
      <Icon size={15} strokeWidth={active ? 2 : 1.75} className="shrink-0" />
      {!collapsed && <span className="text-xs font-medium truncate">{label}</span>}
    </Link>
  );
}

// ── Sidebar ───────────────────────────────────────────────────────────────────

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function Sidebar() {
  const { user, clearAuth } = useAuthStore();
  const { sidebarCollapsed: collapsed, toggleSidebar } = useUIStore();
  const { data } = useDashboard();
  const router = useRouter();

  const streak = data?.stats.streakCurrent ?? 0;
  const activeDays: boolean[] = data?.stats.streakDays ?? Array(7).fill(false);

  function logout() {
    clearAuth();
    router.push('/login');
  }

  return (
    <aside
      className={`fixed left-0 top-0 h-full flex flex-col bg-[#0d0d0d] border-r border-[#1f1f1f] z-40 transition-all duration-200 ${
        collapsed ? 'w-14' : 'w-52'
      }`}
    >
      {/* Toggle — right border, vertically centered */}
      <button
        onClick={toggleSidebar}
        title={collapsed ? 'Expand' : 'Collapse'}
        className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#e8400c] border border-[#ff5a2a] flex items-center justify-center text-white hover:bg-[#ff4d1a] transition-all z-50 shadow-md shadow-[#e8400c]/30"
      >
        {collapsed
          ? <ChevronRight size={11} strokeWidth={2} />
          : <ChevronLeft size={11} strokeWidth={2} />
        }
      </button>

      {/* Header */}
      <Link
        href="/"
        className={`flex items-center h-14 border-b border-[#1f1f1f] shrink-0 hover:bg-[#131313] transition-colors overflow-hidden ${
          collapsed ? 'justify-center px-0' : 'gap-3 px-3'
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="DeepChess" width={26} height={26} className="shrink-0 rounded" style={{ background: '#0d0d0d' }} />
        {!collapsed && (
          <span className="text-sm font-bold tracking-widest uppercase text-zinc-100 whitespace-nowrap">
            Deep<span className="text-[#e8400c]">Chess</span>
          </span>
        )}
      </Link>

      {/* Home */}
      <div className="border-b border-[#1f1f1f]">
        <NavItem href="/" label="Home" icon={Home} collapsed={collapsed} />
      </div>

      {/* Primary nav */}
      <nav className="flex flex-col border-b border-[#1f1f1f] py-1 overflow-y-auto flex-1">
        {!collapsed && (
          <span className="px-3 pt-1.5 pb-1 text-[9px] font-semibold uppercase tracking-widest text-zinc-700">
            Menu
          </span>
        )}
        <DropRight
          collapsed={collapsed}
          triggerIcon={Swords}
          triggerLabel="Play"
          triggerHref="/play"
          panelTitle="Play"
          sections={PLAY_SECTIONS}
        />
        <DropRight
          collapsed={collapsed}
          triggerIcon={Dumbbell}
          triggerLabel="Train"
          triggerHref="/train"
          panelTitle="Training Modes"
          sections={TRAIN_SECTIONS}
        />
        <DropRight
          collapsed={collapsed}
          triggerIcon={BrainCircuit}
          triggerLabel="Supercoach"
          triggerHref="/supercoach"
          panelTitle="Supercoach"
          sections={SUPERCOACH_SECTIONS}
        />
        <DropRight
          collapsed={collapsed}
          triggerIcon={Wrench}
          triggerLabel="Tools"
          triggerHref="/tools"
          panelTitle="Tools"
          sections={TOOLS_SECTIONS}
        />
      </nav>

      {/* Bottom */}
      <div className="shrink-0">

        {/* Day streak — expanded only */}
        {!collapsed && (
          <div className="mx-3 mb-3 p-3 rounded-xl bg-[#111] border border-[#1f1f1f]">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-1.5">
                <Flame size={11} strokeWidth={2} className="text-[#e8400c]" />
                <span className="text-[9px] font-semibold uppercase tracking-widest text-zinc-500">
                  Day Streak
                </span>
              </div>
              <span className="font-mono text-xs font-bold text-[#e8400c]">{streak}</span>
            </div>
            <div className="flex items-center justify-between">
              {DAYS.map((d, i) => (
                <div
                  key={i}
                  className={`w-6 h-6 rounded-md flex items-center justify-center text-[8px] font-bold transition-colors ${
                    activeDays[i]
                      ? 'bg-[#e8400c] text-white shadow-sm shadow-[#e8400c33]'
                      : 'bg-[#1a1a1a] text-zinc-700'
                  }`}
                >
                  {d}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* User / auth */}
        <div className="border-t border-[#1f1f1f]">
          {user ? (
            <button
              onClick={logout}
              title={collapsed ? user.username : undefined}
              className={`w-full flex items-center h-14 text-zinc-400 hover:bg-[#161616] transition-all group ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-4'
              }`}
            >
              {/* Avatar */}
              <div className="w-8 h-8 rounded-full bg-[#e8400c] flex items-center justify-center text-[11px] font-bold text-white shrink-0 ring-2 ring-[#2a2a2a] group-hover:ring-[#e8400c]/40 transition-all">
                {user.username[0].toUpperCase()}
              </div>
              {/* Name + logout — expanded only */}
              {!collapsed && (
                <>
                  <span className="text-xs font-semibold text-zinc-200 truncate flex-1 text-left">
                    {user.username}
                  </span>
                  <LogOut size={12} strokeWidth={1.75} className="shrink-0 text-zinc-700 opacity-0 group-hover:opacity-100 group-hover:text-red-400 transition-all" />
                </>
              )}
            </button>
          ) : (
            <Link
              href="/login"
              title={collapsed ? 'Sign In' : undefined}
              className={`flex items-center h-14 text-zinc-500 hover:text-zinc-100 hover:bg-[#161616] transition-all ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-4'
              }`}
            >
              <div className="w-8 h-8 rounded-full border border-[#2a2a2a] flex items-center justify-center shrink-0">
                <LogIn size={13} strokeWidth={1.75} />
              </div>
              {!collapsed && <span className="text-xs font-medium">Sign In</span>}
            </Link>
          )}
        </div>
      </div>
    </aside>
  );
}
