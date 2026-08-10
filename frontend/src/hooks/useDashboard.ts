'use client';

import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api/client';

export interface DashboardStats {
  elo: number;
  eloDeltaWeek: number;
  puzzleAccuracy: number;
  puzzlesSolved: number;
  streakCurrent: number;
  streakDays: boolean[];
}

export interface WeekPerformance {
  total: number;
  wins: number;
  losses: number;
  draws: number;
  avgAccuracy: number;
}

export interface LastGame {
  id: string;
  botId: string;
  playerColor: string;
  status: string;
  movesCount: number;
  accuracy: number | null;
  opening: string;
  createdAt: string;
}

export interface LastActivity {
  type: string;
  detail: string;
  href: string;
  progress: number;
}

export interface DailyPuzzle {
  id: string;
  fen: string;
  rating: number;
  themes: string[];
}

export interface DashboardSummary {
  stats: DashboardStats;
  weekPerformance: WeekPerformance;
  lastGames: LastGame[];
  lastActivity: LastActivity | null;
  dailyPuzzle: DailyPuzzle | null;
}

export function useDashboard() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient.post('/dashboard/streak', {}).catch(() => {});
    apiClient.get<DashboardSummary>('/dashboard/summary')
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return { data, loading, error };
}

export function useUpdateActivity() {
  return (payload: { type: string; detail: string; href: string; progress: number }) =>
    apiClient.post('/dashboard/activity', payload).catch(() => {});
}
