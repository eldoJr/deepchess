import { RequireAuth } from '@/components/layout/RequireAuth';
import { BotGrid } from '@/components/play/BotGrid';

export default function PlayPage() {
  return (
    <RequireAuth>
      <BotGrid />
    </RequireAuth>
  );
}
