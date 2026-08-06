import { Router } from 'express';
import { analysisRouter } from './analysis';
import { gameRouter } from './game';
import { authRouter } from './auth';
import { chatRouter } from './chat';

export const router = Router();

router.use('/auth', authRouter);
router.use('/games', gameRouter);
router.use('/analysis', analysisRouter);
router.use('/chat', chatRouter);

router.get('/health', (_req, res) => res.json({ status: 'ok' }));
