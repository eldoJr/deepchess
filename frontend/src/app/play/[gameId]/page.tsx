import { use } from 'react';
import { BotGameBoard } from '@/components/play/BotGameBoard';

interface Props {
  params: Promise<{ gameId: string }>;
  searchParams: Promise<{ tc?: string }>;
}

export default function BotGamePage({ params, searchParams }: Props) {
  const { gameId } = use(params);
  const { tc } = use(searchParams);
  return <BotGameBoard gameId={gameId} initialTc={tc ?? null} />;
}
