import { Suspense } from 'react';
import { OpeningTrainer } from '@/components/openings/OpeningTrainer';

export default function TrainOpeningsPage() {
  return (
    <Suspense fallback={null}>
      <OpeningTrainer />
    </Suspense>
  );
}
