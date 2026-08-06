import type { Request, Response, NextFunction } from 'express';
import { LLMService } from '../services/llm/llmService';

const llmService = new LLMService();

export async function chatAboutPosition(req: Request, res: Response, next: NextFunction) {
  try {
    const { fen, question, history } = req.body;
    const answer = await llmService.chatAboutPosition({ fen, question, history });
    res.json({ answer });
  } catch (err) {
    next(err);
  }
}
