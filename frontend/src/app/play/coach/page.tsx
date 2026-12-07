'use client';
import { useState } from 'react';
import { CoachGame } from '@/components/coach/CoachGame';
import { CoachSetup } from '@/components/coach/CoachSetup';
import type { GameSetup } from '@/components/coach/config';

export default function PlayCoachPage() {
  const [setup, setSetup] = useState<GameSetup | null>(null);
  const [round, setRound] = useState(0);

  if (!setup) return <CoachSetup onStart={setSetup} />;
  return (
    <CoachGame
      key={round}
      setup={setup}
      onRematch={() => setRound((r) => r + 1)}
      onNewGame={() => {
        setSetup(null);
        setRound((r) => r + 1);
      }}
    />
  );
}
