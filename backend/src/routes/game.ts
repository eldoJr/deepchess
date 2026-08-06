import { Router } from 'express';
import { getGames, getGame, importPGN, deleteGame } from '../controllers/gameController';
import { authenticate } from '../middleware/authenticate';

export const gameRouter = Router();

gameRouter.use(authenticate);
gameRouter.get('/', getGames);
gameRouter.get('/:id', getGame);
gameRouter.post('/import', importPGN);
gameRouter.delete('/:id', deleteGame);
