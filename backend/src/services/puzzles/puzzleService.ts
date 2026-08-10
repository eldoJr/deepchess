import { db } from '../../config/database';

export class PuzzleService {
  async getDaily() {
    const today = new Date().toISOString().slice(0, 10);
    const { data } = await db
      .from('puzzles')
      .select('*')
      .eq('is_daily', true)
      .eq('daily_date', today)
      .single();
    return data ?? null;
  }

  async getById(id: string) {
    const { data, error } = await db.from('puzzles').select('*').eq('id', id).single();
    if (error) throw Object.assign(new Error('Puzzle not found'), { status: 404 });
    return data;
  }

  async getRandom(limit = 10) {
    const { data } = await db
      .from('puzzles')
      .select('id, fen, rating, themes')
      .limit(limit);
    return data ?? [];
  }

  async recordAttempt(userId: string, puzzleId: string, solved: boolean, timeSecs: number) {
    await db.from('puzzle_attempts').insert({ user_id: userId, puzzle_id: puzzleId, solved, time_secs: timeSecs });

    // Update user puzzle accuracy
    const { data: attempts } = await db
      .from('puzzle_attempts')
      .select('solved')
      .eq('user_id', userId);

    if (attempts && attempts.length > 0) {
      const solved_count = attempts.filter((a) => a.solved).length;
      const accuracy = (solved_count / attempts.length) * 100;
      await db.from('user_stats').upsert(
        { user_id: userId, puzzle_accuracy: accuracy, puzzles_solved: solved_count, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' }
      );
    }

    return { ok: true };
  }
}
