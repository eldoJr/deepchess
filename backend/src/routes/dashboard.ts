import { Router } from 'express';
import { getSummary, updateActivity, touchStreak } from '../controllers/dashboardController';
import { authenticate } from '../middleware/authenticate';

export const dashboardRouter = Router();
dashboardRouter.use(authenticate);
dashboardRouter.get('/summary', getSummary);
dashboardRouter.post('/activity', updateActivity);
dashboardRouter.post('/streak', touchStreak);
