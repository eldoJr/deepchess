import type { Request, Response, NextFunction } from 'express';
import { DashboardService } from '../services/dashboard/dashboardService';

const svc = new DashboardService();

export async function getSummary(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await svc.getSummary(req.user!.id);
    res.json(data);
  } catch (err) { next(err); }
}

export async function updateActivity(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await svc.updateActivity(req.user!.id, req.body);
    res.json(result);
  } catch (err) { next(err); }
}

export async function touchStreak(req: Request, res: Response, next: NextFunction) {
  try {
    await svc.updateStreak(req.user!.id);
    res.json({ ok: true });
  } catch (err) { next(err); }
}
