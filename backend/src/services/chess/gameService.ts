import { Chess } from 'chess.js';
import { db } from '../../config/database';

export class GameService {
  async getUserGames(userId: string) {
    const { data, error } = await db
      .from('games')
      .select('id, white, black, result, opening, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getGame(id: string, userId: string) {
    const { data, error } = await db
      .from('games')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error) throw Object.assign(new Error('Game not found'), { status: 404 });
    return data;
  }

  async importFromPGN(pgn: string, userId: string) {
    const chess = new Chess();
    chess.loadPgn(pgn);
    const h = chess.header();

    const { data, error } = await db
      .from('games')
      .insert({
        user_id: userId,
        pgn,
        white: h['White'] ?? 'Unknown',
        black: h['Black'] ?? 'Unknown',
        result: h['Result'] ?? '*',
        opening: h['Opening'] ?? null,
        date: h['Date'] ?? null,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteGame(id: string, userId: string) {
    const { error } = await db
      .from('games')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) throw error;
  }
}
