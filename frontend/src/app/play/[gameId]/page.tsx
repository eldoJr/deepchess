import { use } from 'react';
import { BotGameBoard } from '@/components/play/BotGameBoard';

export default function BotGamePage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = use(params);
  return <BotGameBoard gameId={gameId} />;
}
