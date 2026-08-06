'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Menu, X, BarChart2, BookOpen, LayoutDashboard,
  Upload, LogIn, LogOut, ChevronRight, Cpu, Swords, User,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

const NAV = [
  { href: '/play',      label: 'Play',       icon: Swords,          desc: 'Play vs AI bots'      },
  { href: '/analysis',  label: 'Analysis',   icon: BarChart2,       desc: 'Analyze any position' },
  { href: '/dashboard', label: 'My Games',   icon: LayoutDashboard, desc: 'Game history & stats' },
  { href: '/openings',  label: 'Openings',   icon: BookOpen,        desc: 'Opening explorer'     },
  { href: '/import',    label: 'Import PGN', icon: Upload,          desc: 'Import a game file'   },
];

export function Sidebar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, clearAuth } = useAuthStore();

  function logout() {
    clearAuth();
    setOpen(false);
    router.push('/login');
  }

  return (
    <>
      {/* Fixed icon rail */}
      <aside className="fixed left-0 top-0 h-full w-14 bg-[#0a0a0a] border-r border-[#1f1f1f] flex flex-col items-center py-3 z-40">
        <button
          onClick={() => setOpen(true)}
          className="w-9 h-9 flex items-center justify-center text-zinc-500 hover:text-zinc-100 hover:bg-[#161616] transition-all mb-3"
        >
          <Menu size={16} strokeWidth={1.75} />
        </button>

        <Link href="/" className="mb-5 flex items-center justify-center w-9 h-9 hover:bg-[#161616] transition-colors">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="DeepChess" width={24} height={24} style={{ display: 'block', background: '#0a0a0a' }} />
        </Link>

        <div className="w-5 h-px bg-[#1f1f1f] mb-3" />

        <nav className="flex flex-col items-center gap-0.5 flex-1 w-full px-2">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link key={href} href={href} title={label}
                className={`relative w-full h-9 flex items-center justify-center transition-all ${
                  active ? 'text-[#e8400c] bg-[#1a0a06]' : 'text-zinc-600 hover:text-zinc-200 hover:bg-[#161616]'
                }`}
              >
                {active && <span className="absolute left-0 top-0 h-full w-0.5 bg-[#e8400c]" />}
                <Icon size={16} strokeWidth={active ? 2 : 1.75} />
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col items-center gap-0.5 w-full px-2">
          <div className="w-5 h-px bg-[#1f1f1f] mb-2" />
          {user ? (
            <button
              title={user.username}
              onClick={() => setOpen(true)}
              className="w-full h-9 flex items-center justify-center transition-all hover:bg-[#161616]"
            >
              <div className="w-6 h-6 bg-[#e8400c] flex items-center justify-center text-[10px] font-bold text-white">
                {user.username[0].toUpperCase()}
              </div>
            </button>
          ) : (
            <Link href="/login" title="Sign In"
              className="w-full h-9 flex items-center justify-center text-zinc-600 hover:text-zinc-200 hover:bg-[#161616] transition-all"
            >
              <LogIn size={16} strokeWidth={1.75} />
            </Link>
          )}
        </div>
      </aside>

      {/* Backdrop */}
      <div
        onClick={() => setOpen(false)}
        className={`fixed inset-0 z-50 bg-black/70 backdrop-blur-sm transition-opacity duration-200 ${
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Drawer */}
      <div className={`fixed left-0 top-0 h-full w-72 bg-[#0d0d0d] border-r border-[#1f1f1f] z-50 flex flex-col transition-transform duration-200 ease-out ${
        open ? 'translate-x-0' : '-translate-x-full'
      }`}>
        {/* Header */}
        <div className="h-14 flex items-center justify-between px-4 border-b border-[#1f1f1f] shrink-0">
          <Link href="/" onClick={() => setOpen(false)} className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="DeepChess" width={26} height={26} style={{ display: 'block', background: '#0d0d0d' }} />
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-widest uppercase text-zinc-100 leading-tight">
                Deep<span className="text-[#e8400c]">Chess</span>
              </span>
              <span className="text-[9px] text-zinc-600 tracking-wider uppercase">AI Analysis Platform</span>
            </div>
          </Link>
          <button onClick={() => setOpen(false)}
            className="w-7 h-7 flex items-center justify-center text-zinc-600 hover:text-zinc-200 hover:bg-[#1a1a1a] transition-all"
          >
            <X size={14} strokeWidth={1.75} />
          </button>
        </div>

        {/* User card */}
        {user ? (
          <div className="px-4 py-3 border-b border-[#1f1f1f] flex items-center gap-3">
            <div className="w-8 h-8 bg-[#e8400c] flex items-center justify-center text-sm font-bold text-white shrink-0">
              {user.username[0].toUpperCase()}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-zinc-100 truncate">{user.username}</span>
              <span className="text-[10px] text-zinc-600 truncate">{user.email}</span>
            </div>
          </div>
        ) : (
          <Link href="/login" onClick={() => setOpen(false)}
            className="px-4 py-3 border-b border-[#1f1f1f] flex items-center gap-3 hover:bg-[#161616] transition-colors"
          >
            <div className="w-8 h-8 border border-[#1f1f1f] flex items-center justify-center text-zinc-600">
              <User size={14} strokeWidth={1.75} />
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-zinc-400">Not signed in</span>
              <span className="text-[10px] text-[#e8400c]">Sign in or register →</span>
            </div>
          </Link>
        )}

        {/* Nav */}
        <nav className="flex flex-col flex-1 py-4 px-3 overflow-y-auto">
          <p className="px-2 mb-2 text-[9px] font-semibold uppercase tracking-widest text-zinc-700">Main Menu</p>
          {NAV.map(({ href, label, desc, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link key={href} href={href} onClick={() => setOpen(false)}
                className={`relative flex items-center gap-3 px-3 py-2.5 mb-0.5 transition-all group ${
                  active ? 'bg-[#1a0a06] text-[#e8400c]' : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#161616]'
                }`}
              >
                {active && <span className="absolute left-0 top-0 h-full w-0.5 bg-[#e8400c]" />}
                <span className={`shrink-0 ${active ? 'text-[#e8400c]' : 'text-zinc-600 group-hover:text-zinc-400'}`}>
                  <Icon size={15} strokeWidth={active ? 2 : 1.75} />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-medium leading-tight">{label}</span>
                  <span className={`text-[10px] leading-tight truncate ${active ? 'text-[#a83008]' : 'text-zinc-600'}`}>{desc}</span>
                </div>
                <ChevronRight size={12} strokeWidth={1.5}
                  className={`ml-auto shrink-0 transition-opacity ${active ? 'opacity-100 text-[#e8400c]' : 'opacity-0 group-hover:opacity-40'}`}
                />
              </Link>
            );
          })}

          <div className="mt-4 mx-2 px-3 py-3 bg-[#111] border border-[#1f1f1f] flex items-center gap-3">
            <Cpu size={14} strokeWidth={1.5} className="text-[#e8400c] shrink-0" />
            <div className="flex flex-col">
              <span className="text-[10px] font-medium text-zinc-300">Nemotron Ultra</span>
              <span className="text-[9px] text-zinc-600">NVIDIA NIM · Streaming</span>
            </div>
            <span className="ml-auto w-1.5 h-1.5 bg-emerald-500 shrink-0" />
          </div>
        </nav>

        {/* Footer */}
        <div className="border-t border-[#1f1f1f] px-3 py-3 flex flex-col gap-0.5 shrink-0">
          {user ? (
            <button onClick={logout}
              className="flex items-center gap-3 px-3 py-2.5 text-zinc-400 hover:text-red-400 hover:bg-[#161616] transition-all group w-full text-left"
            >
              <LogOut size={15} strokeWidth={1.75} className="text-zinc-600 group-hover:text-red-400" />
              <span className="text-xs font-medium">Sign Out</span>
            </button>
          ) : (
            <Link href="/login" onClick={() => setOpen(false)}
              className="flex items-center gap-3 px-3 py-2.5 text-zinc-400 hover:text-zinc-100 hover:bg-[#161616] transition-all group"
            >
              <LogIn size={15} strokeWidth={1.75} className="text-zinc-600 group-hover:text-zinc-400" />
              <span className="text-xs font-medium">Sign In</span>
            </Link>
          )}
          <div className="px-3 pt-2 flex items-center justify-between">
            <p className="text-[9px] text-zinc-700 uppercase tracking-widest">v1.0.0</p>
            <p className="text-[9px] text-zinc-700">Nemotron · Stockfish 16</p>
          </div>
        </div>
      </div>
    </>
  );
}
