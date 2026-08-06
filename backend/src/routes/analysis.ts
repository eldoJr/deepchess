import { Router } from 'express';
import { analyzePosition, analyzeGame } from '../controllers/analysisController';
import { authenticate } from '../middleware/authenticate';

export const analysisRouter = Router();

analysisRouter.post('/position', authenticate, analyzePosition);
analysisRouter.post('/game', authenticate, analyzeGame);
