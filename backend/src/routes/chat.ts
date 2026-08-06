import { Router } from 'express';
import { chatAboutPosition, streamChatAboutPosition } from '../controllers/chatController';
import { authenticate } from '../middleware/authenticate';

export const chatRouter = Router();

chatRouter.post('/position', authenticate, chatAboutPosition);
chatRouter.post('/position/stream', authenticate, streamChatAboutPosition);
