'use client';
import { useEffect, useState } from 'react';

/** True after the first client render. Gates UI that reads persisted stores so it matches the server HTML. */
export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
