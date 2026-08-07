import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { BotService } from '../services/chess/botService';

const botService = new BotService();

export function initSocket(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    cors: { origin: process.env.FRONTEND_URL, credentials: true },
  });

  io.on('connection', (socket) => {
    // Analysis room
    socket.on('join:analysis', (gameId: string) => {
      socket.join(`analysis:${gameId}`);
    });

    socket.on('analysis:update', (data: { gameId: string; moveIndex: number; eval: number }) => {
      io.to(`analysis:${data.gameId}`).emit('analysis:result', data);
    });

    // Bot game room
    socket.on('bot:join', async (gameId: string) => {
      socket.join(`bot:${gameId}`);

      // Emit current game state so the client is up-to-date (handles reconnects)
      try {
        const game = await botService.getOrLoadGame(gameId);
        if (game) {
          socket.emit('bot:state', {
            fen: game.fen,
            moves: game.moves,
            status: game.status,
            lastMove: game.moves.length >= 1
              ? [game.moves[game.moves.length - 1]]
              : [],
          });
        }
      } catch {
        // Non-critical
      }
    });

    socket.on('bot:move', async (data: { gameId: string; userId: string; move: string }) => {
      try {
        const result = await botService.makePlayerMove(data.gameId, data.userId, data.move);

        // Skill-based bot thinking delay (100ms – 2500ms)
        if (result.botMove) {
          const game = await botService.getOrLoadGame(data.gameId);
          const bot = game ? (await import('../config/bots')).getBotById(game.botId) : null;
          const skill = bot?.skillLevel ?? 10;
          const minMs = 100 + skill * 20;
          const maxMs = 400 + skill * 100;
          await new Promise((r) => setTimeout(r, minMs + Math.random() * (maxMs - minMs)));
        }

        // Emit updated game state to all in room
        io.to(`bot:${data.gameId}`).emit('bot:state', {
          fen: result.game.fen,
          moves: result.game.moves,
          status: result.game.status,
          botMove: result.botMove,
          lastMove: result.botMove
            ? result.game.moves.slice(-2)
            : [data.move],
        });

        if (result.game.status !== 'active') {
          io.to(`bot:${data.gameId}`).emit('bot:gameover', {
            status: result.game.status,
            pgn: result.game.pgn,
          });
        }
      } catch (err: any) {
        socket.emit('bot:error', { message: err.message });
      }
    });

    socket.on('bot:resign', async (data: { gameId: string; userId: string }) => {
      try {
        const game = await botService.resignGame(data.gameId, data.userId);
        io.to(`bot:${data.gameId}`).emit('bot:gameover', { status: 'resigned', pgn: game.pgn });
      } catch (err: any) {
        socket.emit('bot:error', { message: err.message });
      }
    });

    socket.on('disconnect', () => {});
  });

  return io;
}
