'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { Skeleton } from '@/components/ui';

/** True once the persisted auth state has been read from localStorage. */
function useAuthHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const api = useAuthStore.persist;
    if (api.hasHydrated()) setHydrated(true);
    return api.onFinishHydration(() => setHydrated(true));
  }, []);
  return hydrated;
}

/**
 * Gates a page on a signed-in user. Waits for the persisted session to load
 * before deciding, so a hard refresh never bounces a signed-in user to /login.
 */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((s) => s.token);
  const hydrated = useAuthHydrated();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (hydrated && !token) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [hydrated, token, router, pathname]);

  if (!hydrated || !token) {
    return (
      <div className="mx-auto w-full max-w-[1240px] px-12 pt-10" aria-busy="true">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="mt-6 h-16 w-[min(560px,80%)]" />
        <Skeleton className="mt-4 h-4 w-[min(420px,60%)]" />
      </div>
    );
  }
  return <>{children}</>;
}
