import { GameList } from '@/components/analysis/GameList';

export default function DashboardPage() {
  return (
    <main className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-6">My Games</h1>
      <GameList />
    </main>
  );
}
