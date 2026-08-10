import type { Request, Response, NextFunction } from 'express';
import { PuzzleService } from '../services/puzzles/puzzleService';

const svc = new PuzzleService();

export async function getDaily(_req: Request, res: Response, next: NextFunction) {
  try {
    const puzzle = await svc.getDaily();
    if (!puzzle) return res.status(404).json({ error: 'No daily puzzle set' });
    res.json(puzzle);
  } catch (err) { next(err); }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await svc.getById(req.params.id));
  } catch (err) { next(err); }
}

export async function getRandom(req: Request, res: Response, next: NextFunction) {
  try {
    const limit = Math.min(Number(req.query.limit ?? 10), 50);
    res.json(await svc.getRandom(limit));
  } catch (err) { next(err); }
}

export async function recordAttempt(req: Request, res: Response, next: NextFunction) {
  try {
    const { puzzleId, solved, timeSecs } = req.body;
    res.json(await svc.recordAttempt(req.user!.id, puzzleId, solved, timeSecs ?? 0));
  } catch (err) { next(err); }
}
