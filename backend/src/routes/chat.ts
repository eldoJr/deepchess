import { Router } from 'express';
import { chatAboutPosition } from '../controllers/chatController';
import { authenticate } from '../middleware/authenticate';

export const chatRouter = Router();

chatRouter.post('/position', authenticate, chatAboutPosition);
