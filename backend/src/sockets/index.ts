import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';

export function initSocket(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    cors: { origin: process.env.FRONTEND_URL, credentials: true },
  });

  io.on('connection', (socket) => {
    console.log(`Client connected: ${socket.id}`);

    socket.on('join:analysis', (gameId: string) => {
      socket.join(`analysis:${gameId}`);
    });

    socket.on('analysis:update', (data: { gameId: string; moveIndex: number; eval: number }) => {
      io.to(`analysis:${data.gameId}`).emit('analysis:result', data);
    });

    socket.on('disconnect', () => {
      console.log(`Client disconnected: ${socket.id}`);
    });
  });

  return io;
}
