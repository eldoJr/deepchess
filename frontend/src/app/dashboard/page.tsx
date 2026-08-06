import { GameList } from '@/components/analysis/GameList';
import { DashboardStats } from '@/components/analysis/DashboardStats';
import Link from 'next/link';

export default function DashboardPage() {
  return (
    <div className="flex-1 flex flex-col">
      {/* Page header */}
      <div className="border-b border-surface-border">
        <div className="max-w-screen-xl mx-auto px-6 py-8 flex items-end justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-1 h-3 bg-primary" />
              <span className="text-[10px] font-medium tracking-widest uppercase text-zinc-500">Game Library</span>
            </div>
            <h1 className="text-2xl font-bold text-zinc-100 tracking-tight">My Games</h1>
          </div>
          <Link
            href="/import"
            className="h-8 px-4 bg-primary hover:bg-primary-hover text-white text-xs font-semibold tracking-wide flex items-center transition-colors"
          >
            + Import PGN
          </Link>
        </div>
      </div>

      <div className="max-w-screen-xl mx-auto px-6 py-8 w-full flex flex-col gap-8">
        <DashboardStats />
        <GameList />
      </div>
    </div>
  );
}
