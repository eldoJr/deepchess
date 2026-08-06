import { BotGameBoard } from '@/components/play/BotGameBoard';

export default function BotGamePage({ params }: { params: { gameId: string } }) {
  return <BotGameBoard gameId={params.gameId} />;
}
