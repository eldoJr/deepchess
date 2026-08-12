import { Router } from 'express';
import {
  chat,
  supercoachChat,
  supercoachInsight,
  supercoachReport,
  chatAboutPosition,
  streamChatAboutPosition,
} from '../controllers/chatController';
import { authenticate } from '../middleware/authenticate';

export const chatRouter = Router();

// Main streaming chat (general + position)
chatRouter.post('/', authenticate, chat);

// Supercoach data-aware endpoints
chatRouter.post('/supercoach', authenticate, supercoachChat);
chatRouter.post('/supercoach/insight', authenticate, supercoachInsight);
chatRouter.post('/supercoach/report', authenticate, supercoachReport);

// Legacy compat
chatRouter.post('/position', authenticate, chatAboutPosition);
chatRouter.post('/position/stream', authenticate, streamChatAboutPosition);
