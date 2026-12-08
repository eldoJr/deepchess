import { Suspense } from 'react';
import { RequireAuth } from '@/components/layout/RequireAuth';
import { BotGrid } from '@/components/play/BotGrid';

export default function PlayPage() {
  return (
    <RequireAuth>
      <Suspense fallback={null}>
        <BotGrid />
      </Suspense>
    </RequireAuth>
  );
}
