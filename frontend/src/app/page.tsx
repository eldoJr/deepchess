import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-5xl font-bold tracking-tight">DeepChess</h1>
      <p className="text-zinc-400 text-lg">AI-powered chess analysis & coaching</p>
      <div className="flex gap-4">
        <Link href="/analysis" className="px-6 py-3 bg-amber-500 text-black font-semibold rounded-lg hover:bg-amber-400 transition">
          Analyze Position
        </Link>
        <Link href="/dashboard" className="px-6 py-3 border border-zinc-700 rounded-lg hover:border-zinc-500 transition">
          My Games
        </Link>
      </div>
    </main>
  );
}
