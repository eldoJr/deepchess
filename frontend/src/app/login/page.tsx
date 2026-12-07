'use client';
import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import { ShowcaseBoard } from '@/components/board/ShowcaseBoard';
import { Button, Field, Input, Reveal } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { EASE_EXPO, SPRING_UI } from '@/lib/motion';

type Tab = 'login' | 'register';

interface FieldErrors {
  email?: string;
  username?: string;
  password?: string;
}

const TABS: readonly { value: Tab; label: string }[] = [
  { value: 'login', label: 'Sign in' },
  { value: 'register', label: 'Create account' },
];

function validate(tab: Tab, email: string, username: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = 'Enter a valid email address.';
  if (tab === 'register' && username.trim().length < 2) errors.username = 'Choose a username with at least 2 characters.';
  if (password.length < (tab === 'register' ? 8 : 1)) errors.password = tab === 'register' ? 'Use at least 8 characters.' : 'Enter your password.';
  return errors;
}

export default function LoginPage() {
  const [tab, setTab] = useState<Tab>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const { login, register, loading, error } = useAuth();

  const switchTab = (next: Tab) => {
    setTab(next);
    setErrors({});
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = validate(tab, email, username, password);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      document.getElementById(found.email ? 'auth-email' : found.username ? 'auth-username' : 'auth-password')?.focus();
      return;
    }
    if (tab === 'login') void login(email.trim(), password);
    else void register(email.trim(), password, username.trim());
  };

  return (
    <div className="mx-auto grid min-h-screen w-full max-w-[1520px] items-center gap-16 px-12 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] xl:gap-28">
      <section className="hidden min-w-0 flex-col gap-12 lg:flex">
        <Reveal index={0}>
          <span className="eyebrow">DeepChess</span>
          <h1 className="display mt-5 text-[clamp(56px,6vw,104px)] text-bone">
            Study the
            <br />
            <span className="display-serif text-primary">position,</span> not the
            <br />
            noise.
          </h1>
        </Reveal>
        <Reveal index={2} className="w-full max-w-[460px]">
          <ShowcaseBoard />
        </Reveal>
      </section>

      <Reveal index={1} className="w-full">
        <div role="tablist" aria-label="Account" className="relative mb-10 flex gap-8 border-b border-ink-line">
          {TABS.map((t) => {
            const on = tab === t.value;
            return (
              <button
                key={t.value}
                type="button"
                role="tab"
                id={`tab-${t.value}`}
                aria-selected={on}
                aria-controls="auth-panel"
                onClick={() => switchTab(t.value)}
                className={`relative pb-4 text-[15px] font-medium tracking-tight transition-colors duration-400 ease-expo ${on ? 'text-bone' : 'text-bone-faint hover:text-bone'}`}
              >
                {t.label}
                {on && <motion.span layoutId="auth-underline" className="absolute inset-x-0 -bottom-px h-px bg-primary" transition={SPRING_UI} />}
              </button>
            );
          })}
        </div>

        <h2 className="display text-[40px] text-bone">
          {tab === 'login' ? (
            <>
              Welcome <span className="display-serif text-primary">back.</span>
            </>
          ) : (
            <>
              Start <span className="display-serif text-primary">here.</span>
            </>
          )}
        </h2>
        <p className="mt-3 text-[14px] text-bone-faint">
          {tab === 'login' ? 'Sign in to sync your games and progress.' : 'An account keeps your games and training in sync across devices.'}
        </p>

        <form id="auth-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} onSubmit={onSubmit} noValidate className="mt-9 flex flex-col gap-6">
          <Field label="Email" htmlFor="auth-email" error={errors.email}>
            <Input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={errors.email ? true : undefined}
              required
            />
          </Field>

          <AnimatePresence initial={false}>
            {tab === 'register' && (
              <motion.div key="username" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.5, ease: EASE_EXPO }} className="overflow-hidden">
                <Field label="Username" htmlFor="auth-username" error={errors.username}>
                  <Input
                    id="auth-username"
                    name="username"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    aria-invalid={errors.username ? true : undefined}
                    required
                  />
                </Field>
              </motion.div>
            )}
          </AnimatePresence>

          <Field label="Password" htmlFor="auth-password" error={errors.password} hint={tab === 'register' ? 'At least 8 characters.' : undefined}>
            <div className="relative">
              <Input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={errors.password ? true : undefined}
                className="pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-bone-faint transition-colors duration-400 ease-expo hover:text-bone"
              >
                {showPassword ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
              </button>
            </div>
          </Field>

          {error && (
            <p role="alert" className="border-l border-bad pl-3 text-[13px] text-bad">
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
            {tab === 'login' ? 'Sign in' : 'Create account'}
          </Button>
        </form>
      </Reveal>
    </div>
  );
}
