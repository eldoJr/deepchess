import type { Request, Response, NextFunction } from 'express';
import { AnalysisService } from '../services/analysis/analysisService';

const analysisService = new AnalysisService();

export async function analyzePosition(req: Request, res: Response, next: NextFunction) {
  try {
    const { fen, depth = 20 } = req.body;
    const result = await analysisService.analyzePosition(fen, depth);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function analyzeGame(req: Request, res: Response, next: NextFunction) {
  try {
    const { pgn } = req.body;
    const result = await analysisService.analyzeFullGame(pgn);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
