import { Chess } from 'chess.js';
import { db } from '../../config/database';

export class GameService {
  async getUserGames(userId: string) {
    const { rows } = await db.query(
      `SELECT id, white, black, result, opening, created_at FROM games WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId]
    );
    return rows;
  }

  async getGame(id: string, userId: string) {
    const { rows } = await db.query(
      `SELECT * FROM games WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );
    if (!rows[0]) throw Object.assign(new Error('Game not found'), { status: 404 });
    return rows[0];
  }

  async importFromPGN(pgn: string, userId: string) {
    const chess = new Chess();
    chess.loadPgn(pgn);
    const h = chess.header();

    const { rows } = await db.query(
      `INSERT INTO games (user_id, pgn, white, black, result, opening, date)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [userId, pgn, h['White'] ?? 'Unknown', h['Black'] ?? 'Unknown', h['Result'] ?? '*', h['Opening'] ?? null, h['Date'] ?? null]
    );
    return rows[0];
  }

  async deleteGame(id: string, userId: string) {
    await db.query(`DELETE FROM games WHERE id = $1 AND user_id = $2`, [id, userId]);
  }
}
