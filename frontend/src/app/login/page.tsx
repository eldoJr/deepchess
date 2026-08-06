'use client';

import Link from 'next/link';
import { useState } from 'react';

export default function LoginPage() {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');

  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="w-full max-w-sm flex flex-col gap-0 border border-surface-border">
        {/* Header */}
        <div className="px-6 py-5 border-b border-surface-border flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="w-1 h-3 bg-primary" />
            <span className="text-[10px] font-medium tracking-widest uppercase text-zinc-500">DeepChess</span>
          </div>
          <h1 className="text-lg font-bold text-zinc-100">
            {tab === 'login' ? 'Sign in to your account' : 'Create an account'}
          </h1>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-surface-border">
          {(['login', 'register'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 h-9 text-xs font-medium tracking-wider uppercase transition-colors ${
                tab === t ? 'text-primary border-b-2 border-primary' : 'text-zinc-600 hover:text-zinc-300'
              }`}
            >
              {t === 'login' ? 'Sign In' : 'Register'}
            </button>
          ))}
        </div>

        {/* Form */}
        <div className="px-6 py-6 flex flex-col gap-4">
          {tab === 'register' && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase tracking-widest text-zinc-500">Username</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="your_username"
                className="h-9 px-3 bg-surface border border-surface-border focus:border-zinc-600 outline-none text-xs text-zinc-300 placeholder-zinc-700 transition-colors"
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] uppercase tracking-widest text-zinc-500">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-9 px-3 bg-surface border border-surface-border focus:border-zinc-600 outline-none text-xs text-zinc-300 placeholder-zinc-700 transition-colors"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] uppercase tracking-widest text-zinc-500">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-9 px-3 bg-surface border border-surface-border focus:border-zinc-600 outline-none text-xs text-zinc-300 placeholder-zinc-700 transition-colors"
            />
          </div>

          <button className="h-10 bg-primary hover:bg-primary-hover text-white text-sm font-semibold tracking-wide transition-colors mt-1">
            {tab === 'login' ? 'Sign In' : 'Create Account'}
          </button>

          {tab === 'login' && (
            <p className="text-center text-[10px] text-zinc-600">
              <Link href="#" className="text-zinc-500 hover:text-zinc-300 transition-colors">Forgot password?</Link>
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-surface-border bg-surface-raised">
          <p className="text-[10px] text-zinc-600 text-center">
            By continuing, you agree to our{' '}
            <Link href="#" className="text-zinc-500 hover:text-zinc-300 transition-colors">Terms</Link>
            {' '}and{' '}
            <Link href="#" className="text-zinc-500 hover:text-zinc-300 transition-colors">Privacy Policy</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
