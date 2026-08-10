import { db } from '../../config/database';

export class DashboardService {
  async getSummary(userId: string) {
    const [statsRes, gamesRes, activityRes, puzzleRes] = await Promise.all([
      db.from('user_stats').select('*').eq('user_id', userId).single(),
      db.from('bot_games')
        .select('id, bot_id, player_color, status, moves_count, accuracy, opening, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(5),
      db.from('user_activity').select('*').eq('user_id', userId).single(),
      db.from('puzzles')
        .select('id, fen, rating, themes')
        .eq('is_daily', true)
        .eq('daily_date', new Date().toISOString().slice(0, 10))
        .single(),
    ]);

    let stats = statsRes.data;
    if (!stats) {
      const { data } = await db
        .from('user_stats')
        .insert({ user_id: userId })
        .select('*')
        .single();
      stats = data;
    }

    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    const { data: weekGames } = await db
      .from('bot_games')
      .select('status, player_color, accuracy')
      .eq('user_id', userId)
      .neq('status', 'active')
      .gte('created_at', weekAgo);

    const weekStats = (weekGames ?? []).reduce(
      (acc, g) => {
        const won =
          (g.status === 'checkmate' && g.player_color === 'white') ||
          (g.status === 'resigned' && g.player_color === 'black');
        const lost =
          (g.status === 'checkmate' && g.player_color === 'black') ||
          (g.status === 'resigned' && g.player_color === 'white');
        return {
          total: acc.total + 1,
          wins: acc.wins + (won ? 1 : 0),
          losses: acc.losses + (lost ? 1 : 0),
          draws: acc.draws + (g.status === 'draw' ? 1 : 0),
          accSum: acc.accSum + (Number(g.accuracy) || 0),
        };
      },
      { total: 0, wins: 0, losses: 0, draws: 0, accSum: 0 }
    );

    return {
      stats: {
        elo: stats?.elo ?? 1200,
        eloDeltaWeek: stats?.elo_delta_week ?? 0,
        puzzleAccuracy: Number(stats?.puzzle_accuracy ?? 0),
        puzzlesSolved: stats?.puzzles_solved ?? 0,
        streakCurrent: stats?.streak_current ?? 0,
        streakDays: stats?.streak_days ?? Array(7).fill(false),
      },
      weekPerformance: {
        total: weekStats.total,
        wins: weekStats.wins,
        losses: weekStats.losses,
        draws: weekStats.draws,
        avgAccuracy: weekStats.total > 0 ? Math.round(weekStats.accSum / weekStats.total) : 0,
      },
      lastGames: (gamesRes.data ?? []).map((g) => ({
        id: g.id,
        botId: g.bot_id,
        playerColor: g.player_color,
        status: g.status,
        movesCount: g.moves_count ?? 0,
        accuracy: g.accuracy ? Number(g.accuracy) : null,
        opening: g.opening ?? '—',
        createdAt: g.created_at,
      })),
      lastActivity: activityRes.data
        ? {
            type: activityRes.data.last_type,
            detail: activityRes.data.last_detail,
            href: activityRes.data.last_href,
            progress: activityRes.data.last_progress,
          }
        : null,
      dailyPuzzle: puzzleRes.data
        ? {
            id: puzzleRes.data.id,
            fen: puzzleRes.data.fen,
            rating: puzzleRes.data.rating,
            themes: puzzleRes.data.themes,
          }
        : null,
    };
  }

  async updateActivity(
    userId: string,
    payload: { type: string; detail: string; href: string; progress: number }
  ) {
    const { error } = await db.from('user_activity').upsert(
      {
        user_id: userId,
        last_type: payload.type,
        last_detail: payload.detail,
        last_href: payload.href,
        last_progress: payload.progress,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (error) throw error;
    return { ok: true };
  }

  async updateStreak(userId: string) {
    const { data: stats } = await db
      .from('user_stats')
      .select('streak_current, streak_last_date, streak_days')
      .eq('user_id', userId)
      .single();

    const today = new Date().toISOString().slice(0, 10);
    if (stats?.streak_last_date === today) return;

    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const newStreak = stats?.streak_last_date === yesterday ? (stats.streak_current ?? 0) + 1 : 1;
    const dayIdx = (new Date().getDay() + 6) % 7;
    const days: boolean[] = stats?.streak_last_date === yesterday
      ? [...(stats.streak_days ?? Array(7).fill(false))]
      : Array(7).fill(false);
    days[dayIdx] = true;

    await db.from('user_stats').upsert(
      { user_id: userId, streak_current: newStreak, streak_last_date: today, streak_days: days, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
  }

  async updateElo(userId: string, delta: number) {
    const { data: stats } = await db
      .from('user_stats')
      .select('elo, elo_delta_week')
      .eq('user_id', userId)
      .single();

    await db.from('user_stats').upsert(
      {
        user_id: userId,
        elo: (stats?.elo ?? 1200) + delta,
        elo_delta_week: (stats?.elo_delta_week ?? 0) + delta,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
  }
}
