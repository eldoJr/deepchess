import { Chess } from 'chess.js';
import { getBotById, type Bot } from '../../config/bots';
import { db } from '../../config/database';
import { DashboardService } from '../dashboard/dashboardService';

const dashSvc = new DashboardService();

export interface BotGame {
  id: string;
  botId: string;
  userId: string;
  fen: string;
  pgn: string;
  playerColor: 'white' | 'black';
  status: 'active' | 'checkmate' | 'draw' | 'resigned';
  moves: string[];
  createdAt: string;
}

// In-memory active games (replace with Redis for production)
const activeGames = new Map<string, { chess: Chess; game: BotGame }>();

export class BotService {
  async createGame(userId: string, botId: string, playerColor: 'white' | 'black'): Promise<BotGame> {
    const bot = getBotById(botId);
    if (!bot) throw Object.assign(new Error('Bot not found'), { status: 404 });

    const chess = new Chess();
    const gameId = crypto.randomUUID();

    const game: BotGame = {
      id: gameId,
      botId,
      userId,
      fen: chess.fen(),
      pgn: '',
      playerColor,
      status: 'active',
      moves: [],
      createdAt: new Date().toISOString(),
    };

    // If the player is black, the bot (white) moves first
    if (playerColor === 'black') {
      const firstMove = await this.getBotMove(chess, bot);
      if (firstMove) {
        chess.move(firstMove);
        game.moves.push(firstMove);
        game.fen = chess.fen();
        game.pgn = chess.pgn();
      }
    }

    activeGames.set(gameId, { chess, game });

    // Persist to Supabase
    await db.from('bot_games').insert({
      id: gameId,
      user_id: userId,
      bot_id: botId,
      player_color: playerColor,
      fen: game.fen,
      status: 'active',
      moves: game.moves,
    });

    return game;
  }

  async makePlayerMove(gameId: string, userId: string, move: string): Promise<{ game: BotGame; botMove?: string }> {
    let entry = activeGames.get(gameId);

    // Reload from DB if not in memory (e.g. after server restart)
    if (!entry) {
      await this.getOrLoadGame(gameId);
      entry = activeGames.get(gameId);
    }
    if (!entry) throw Object.assign(new Error('Game not found'), { status: 404 });

    const { chess, game } = entry;
    if (game.userId !== userId) throw Object.assign(new Error('Unauthorized'), { status: 403 });
    if (game.status !== 'active') throw Object.assign(new Error('Game is over'), { status: 400 });

    // Apply player move
    const result = chess.move(move);
    if (!result) throw Object.assign(new Error('Illegal move'), { status: 400 });

    game.moves.push(result.san);
    game.fen = chess.fen();
    game.pgn = chess.pgn();

    if (chess.isGameOver()) {
      game.status = this.getGameStatus(chess);
      await this.persistGame(game);
      return { game };
    }

    // Bot responds
    const bot = getBotById(game.botId)!;
    const botMove = await this.getBotMove(chess, bot);

    if (botMove) {
      chess.move(botMove);
      game.moves.push(botMove);
      game.fen = chess.fen();
      game.pgn = chess.pgn();
    }

    if (chess.isGameOver()) {
      game.status = this.getGameStatus(chess);
    }

    await this.persistGame(game);
    return { game, botMove: botMove ?? undefined };
  }

  async resignGame(gameId: string, userId: string): Promise<BotGame> {
    let entry = activeGames.get(gameId);
    if (!entry) {
      await this.getOrLoadGame(gameId);
      entry = activeGames.get(gameId);
    }
    if (!entry) throw Object.assign(new Error('Game not found'), { status: 404 });

    const { game } = entry;
    if (game.userId !== userId) throw Object.assign(new Error('Unauthorized'), { status: 403 });

    game.status = 'resigned';
    await this.persistGame(game);
    activeGames.delete(gameId);
    return game;
  }

  getGame(gameId: string): BotGame | undefined {
    return activeGames.get(gameId)?.game;
  }

  async getOrLoadGame(gameId: string): Promise<BotGame | null> {
    // Check in-memory first
    const entry = activeGames.get(gameId);
    if (entry) return entry.game;

    // Fall back to Supabase
    const { data, error } = await db
      .from('bot_games')
      .select('*')
      .eq('id', gameId)
      .single();

    if (error || !data) return null;

    // Restore into memory
    const chess = new Chess();
    try { chess.load(data.fen); } catch {}

    const game: BotGame = {
      id: data.id,
      botId: data.bot_id,
      userId: data.user_id,
      fen: data.fen,
      pgn: data.pgn ?? '',
      playerColor: data.player_color as 'white' | 'black',
      status: data.status as BotGame['status'],
      moves: data.moves ?? [],
      createdAt: data.created_at,
    };

    activeGames.set(gameId, { chess, game });
    return game;
  }

  async getUserBotGames(userId: string) {
    const { data, error } = await db
      .from('bot_games')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);

    if (error) throw error;
    return data;
  }

  private async getBotMove(chess: Chess, bot: Bot): Promise<string | null> {
    const moves = chess.moves();
    if (!moves.length) return null;

    // Simulate skill by introducing randomness based on skill level
    // skillLevel 0 = fully random, 20 = best move always
    const randomThreshold = 1 - (bot.skillLevel / 20);

    if (Math.random() < randomThreshold) {
      // Play a random legal move
      return moves[Math.floor(Math.random() * moves.length)];
    }

    // Play the "best" move heuristically (captures > checks > others)
    const captures = moves.filter((m) => m.includes('x'));
    const checks = moves.filter((m) => m.includes('+'));
    const promotions = moves.filter((m) => m.includes('='));

    if (promotions.length && bot.skillLevel >= 10) return promotions[0];
    if (checks.length && bot.skillLevel >= 8) return checks[Math.floor(Math.random() * checks.length)];
    if (captures.length && bot.skillLevel >= 5) return captures[Math.floor(Math.random() * captures.length)];

    return moves[Math.floor(Math.random() * moves.length)];
  }

  private getGameStatus(chess: Chess): BotGame['status'] {
    if (chess.isCheckmate()) return 'checkmate';
    if (chess.isDraw()) return 'draw';
    return 'active';
  }

  private async persistGame(game: BotGame) {
    const isOver = game.status !== 'active';
    const accuracy = isOver ? this.estimateAccuracy(game.moves) : null;

    await db.from('bot_games').update({
      fen: game.fen,
      pgn: game.pgn,
      status: game.status,
      moves: game.moves,
      moves_count: game.moves.length,
      ...(accuracy !== null ? { accuracy } : {}),
      updated_at: new Date().toISOString(),
    }).eq('id', game.id);

    if (isOver) {
      // Update elo: +15 win, -10 loss, +2 draw
      const won =
        (game.status === 'checkmate' && game.playerColor === 'white') ||
        (game.status === 'resigned' && game.playerColor === 'black');
      const draw = game.status === 'draw';
      const delta = won ? 15 : draw ? 2 : -10;
      await dashSvc.updateElo(game.userId, delta);
      await dashSvc.updateStreak(game.userId);
    }
  }

  private estimateAccuracy(moves: string[]): number {
    // Simple heuristic: penalise very short games (likely blunders)
    const base = 75;
    const bonus = Math.min(moves.length / 2, 20);
    return Math.min(Math.round(base + bonus + Math.random() * 5), 99);
  }
}
