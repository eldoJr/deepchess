import { Router } from 'express';
import { getDaily, getById, getRandom, recordAttempt } from '../controllers/puzzleController';
import { authenticate } from '../middleware/authenticate';

export const puzzleRouter = Router();
puzzleRouter.get('/daily', getDaily);
puzzleRouter.get('/random', getRandom);
puzzleRouter.get('/:id', getById);
puzzleRouter.post('/attempt', authenticate, recordAttempt);
