import { Router } from 'express';
import { listBots, createBotGame, makeMove, resignGame, getBotGames, getActiveGame } from '../controllers/botController';
import { authenticate } from '../middleware/authenticate';

export const botRouter = Router();

botRouter.get('/', listBots);
botRouter.get('/games', authenticate, getBotGames);
botRouter.post('/games', authenticate, createBotGame);
botRouter.get('/games/:gameId', authenticate, getActiveGame);
botRouter.post('/games/:gameId/move', authenticate, makeMove);
botRouter.post('/games/:gameId/resign', authenticate, resignGame);
