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

export async function streamChatAboutPosition(req: Request, res: Response, next: NextFunction) {
  try {
    const { fen, question, history } = req.body;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    for await (const chunk of llmService.streamChatAboutPosition({ fen, question, history })) {
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    next(err);
  }
}
