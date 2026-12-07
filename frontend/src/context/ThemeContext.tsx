'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type ThemeMode = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';
export type BoardTheme = 'walnut' | 'slate' | 'sage' | 'ember' | 'mono' | 'night';

export interface BoardThemeMeta {
  id: BoardTheme;
  label: string;
  light: string;
  dark: string;
}

/** Keep in sync with the [data-board] blocks in globals.css. */
export const BOARD_THEMES: readonly BoardThemeMeta[] = [
  { id: 'walnut', label: 'Walnut', light: '#e4dac6', dark: '#9b8268' },
  { id: 'slate', label: 'Slate', light: '#dde2e6', dark: '#7b8a97' },
  { id: 'sage', label: 'Sage', light: '#e6e6d3', dark: '#7d9271' },
  { id: 'ember', label: 'Ember', light: '#efe4d6', dark: '#c06a43' },
  { id: 'mono', label: 'Mono', light: '#d8d5ce', dark: '#8a867e' },
  { id: 'night', label: 'Night', light: '#4a4945', dark: '#2c2b28' },
];

export interface ThemePrefs {
  mode: ThemeMode;
  board: BoardTheme;
  sound: boolean;
  /** Show legal-move dots and capture rings. */
  showLegalMoves: boolean;
  /** Show rank/file labels on the board. */
  showCoordinates: boolean;
}

interface ThemeContextValue extends ThemePrefs {
  resolved: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
  setBoard: (board: BoardTheme) => void;
  setSound: (on: boolean) => void;
  setShowLegalMoves: (on: boolean) => void;
  setShowCoordinates: (on: boolean) => void;
  /** Flips between light and dark (leaving "system" if active). */
  toggle: () => void;
}

export const THEME_STORAGE_KEY = 'deepchess-theme';

const DEFAULTS: ThemePrefs = {
  mode: 'dark',
  board: 'walnut',
  sound: true,
  showLegalMoves: true,
  showCoordinates: true,
};

const MODES: readonly ThemeMode[] = ['dark', 'light', 'system'];

function readPrefs(): ThemePrefs {
  if (typeof window === 'undefined') return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<ThemePrefs>;
    return {
      mode: MODES.includes(parsed.mode as ThemeMode) ? (parsed.mode as ThemeMode) : DEFAULTS.mode,
      board: BOARD_THEMES.some((b) => b.id === parsed.board) ? (parsed.board as BoardTheme) : DEFAULTS.board,
      sound: typeof parsed.sound === 'boolean' ? parsed.sound : DEFAULTS.sound,
      showLegalMoves: typeof parsed.showLegalMoves === 'boolean' ? parsed.showLegalMoves : DEFAULTS.showLegalMoves,
      showCoordinates: typeof parsed.showCoordinates === 'boolean' ? parsed.showCoordinates : DEFAULTS.showCoordinates,
    };
  } catch {
    return DEFAULTS;
  }
}

function systemTheme(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

/**
 * Inline script for <head>: applies the stored theme before first paint so
 * there is no dark/light flash. Must stay dependency-free.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem('${THEME_STORAGE_KEY}')||'{}');var m=p.mode||'dark';var r=m==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):m;var d=document.documentElement;d.setAttribute('data-theme',r);d.setAttribute('data-board',p.board||'walnut');d.style.colorScheme=r;}catch(e){}})();`;

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<ThemePrefs>(DEFAULTS);
  const [resolved, setResolved] = useState<ResolvedTheme>('dark');
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from storage after mount (the boot script already painted the right theme).
  useEffect(() => {
    setPrefs(readPrefs());
    setHydrated(true);
  }, []);

  // Resolve "system" and follow OS changes.
  useEffect(() => {
    if (prefs.mode !== 'system') {
      setResolved(prefs.mode);
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => setResolved(systemTheme());
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [prefs.mode]);

  // Reflect on <html> and persist.
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.setAttribute('data-theme', resolved);
    root.setAttribute('data-board', prefs.board);
    root.style.colorScheme = resolved;
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(prefs));
  }, [prefs, resolved, hydrated]);

  // Cross-tab sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) setPrefs(readPrefs());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const patch = useCallback((p: Partial<ThemePrefs>) => setPrefs((prev) => ({ ...prev, ...p })), []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      ...prefs,
      resolved,
      setMode: (mode) => patch({ mode }),
      setBoard: (board) => patch({ board }),
      setSound: (sound) => patch({ sound }),
      setShowLegalMoves: (showLegalMoves) => patch({ showLegalMoves }),
      setShowCoordinates: (showCoordinates) => patch({ showCoordinates }),
      toggle: () => patch({ mode: resolved === 'dark' ? 'light' : 'dark' }),
    }),
    [prefs, resolved, patch],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
