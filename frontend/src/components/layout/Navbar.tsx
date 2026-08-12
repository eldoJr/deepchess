'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';

const links = [
  { href: '/analysis', label: 'Analysis' },
  { href: '/dashboard', label: 'My Games' },
  { href: '/openings', label: 'Openings' },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, clearAuth } = useAuthStore();

  return (
    <header className="border-b border-surface-border bg-[#0a0a0a] sticky top-0 z-50">
      <div className="max-w-screen-2xl mx-auto px-6 h-12 flex items-center justify-between">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2 group">
            <Image
              src="/logo.png"
              alt="DeepChess"
              width={28}
              height={28}
              className="object-contain"
              style={{ background: '#0a0a0a' }}
            />
            <span className="text-sm font-semibold tracking-widest uppercase text-zinc-100">
              Deep<span className="text-primary">Chess</span>
            </span>
          </Link>

          <nav className="flex items-center gap-1">
            {links.map(({ href, label }) => {
              const active = pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`px-3 h-12 flex items-center text-xs font-medium tracking-wider uppercase transition-colors border-b-2 ${
                    active
                      ? 'text-primary border-primary'
                      : 'text-zinc-500 border-transparent hover:text-zinc-200'
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/import"
            className="text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors px-3 h-7 flex items-center border border-surface-border hover:border-zinc-600"
          >
            Import PGN
          </Link>
          {user ? (
            <button
              onClick={() => { clearAuth(); router.push('/login'); }}
              className="text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors px-4 h-7 flex items-center border border-surface-border hover:border-zinc-600"
            >
              {user.username} · Sign Out
            </button>
          ) : (
            <Link
              href="/login"
              className="text-xs font-medium bg-primary hover:bg-primary-hover text-white transition-colors px-4 h-7 flex items-center"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
