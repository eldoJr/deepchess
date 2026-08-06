'use client';

import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Eye, EyeOff, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [showPw, setShowPw] = useState(false);
  const { login, register, loading, error } = useAuth();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (tab === 'login') login(email, password);
    else register(email, password, username);
  }

  return (
    <div className="flex-1 flex items-center justify-center p-6 min-h-screen">
      <div className="w-full max-w-sm flex flex-col border border-[#1f1f1f]">

        {/* Header */}
        <div className="px-6 py-5 border-b border-[#1f1f1f] flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="w-1 h-3 bg-[#e8400c]" />
            <span className="text-[10px] font-medium tracking-widest uppercase text-zinc-500">DeepChess</span>
          </div>
          <h1 className="text-lg font-bold text-zinc-100">
            {tab === 'login' ? 'Sign in to your account' : 'Create an account'}
          </h1>
          <p className="text-[11px] text-zinc-600">
            {tab === 'login' ? 'Welcome back. Enter your credentials.' : 'Join DeepChess and start improving.'}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#1f1f1f]">
          {(['login', 'register'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 h-9 text-xs font-medium tracking-wider uppercase transition-colors ${
                tab === t
                  ? 'text-[#e8400c] border-b-2 border-[#e8400c]'
                  : 'text-zinc-600 hover:text-zinc-300'
              }`}
            >
              {t === 'login' ? 'Sign In' : 'Register'}
            </button>
          ))}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-6 py-6 flex flex-col gap-4">
          {tab === 'register' && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase tracking-widest text-zinc-500">Username</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="your_username"
                required
                autoComplete="username"
                className="h-9 px-3 bg-[#111] border border-[#1f1f1f] focus:border-zinc-600 outline-none text-xs text-zinc-300 placeholder-zinc-700 transition-colors"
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
              required
              autoComplete="email"
              className="h-9 px-3 bg-[#111] border border-[#1f1f1f] focus:border-zinc-600 outline-none text-xs text-zinc-300 placeholder-zinc-700 transition-colors"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] uppercase tracking-widest text-zinc-500">Password</label>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={6}
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                className="w-full h-9 px-3 pr-9 bg-[#111] border border-[#1f1f1f] focus:border-zinc-600 outline-none text-xs text-zinc-300 placeholder-zinc-700 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-400 transition-colors"
              >
                {showPw ? <EyeOff size={13} strokeWidth={1.75} /> : <Eye size={13} strokeWidth={1.75} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="px-3 py-2 bg-red-950/40 border border-red-900/50 text-xs text-red-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="h-10 bg-[#e8400c] hover:bg-[#ff4d1a] disabled:opacity-50 text-white text-sm font-semibold tracking-wide flex items-center justify-center gap-2 transition-colors mt-1"
          >
            {loading && <Loader2 size={13} strokeWidth={2} className="animate-spin" />}
            {tab === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#1f1f1f] bg-[#0d0d0d]">
          <p className="text-[10px] text-zinc-600 text-center">
            {tab === 'login' ? (
              <>No account?{' '}
                <button onClick={() => setTab('register')} className="text-zinc-400 hover:text-zinc-200 transition-colors">
                  Register here
                </button>
              </>
            ) : (
              <>Already have an account?{' '}
                <button onClick={() => setTab('login')} className="text-zinc-400 hover:text-zinc-200 transition-colors">
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
