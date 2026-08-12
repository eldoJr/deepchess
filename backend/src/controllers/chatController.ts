import type { Request, Response, NextFunction } from 'express';
import { LLMService } from '../services/llm/llmService';
import { DashboardService } from '../services/dashboard/dashboardService';

const llm = new LLMService();
const dash = new DashboardService();

// ── POST /api/chat  (general + position, streaming SSE) ───────────────────────
export async function chat(req: Request, res: Response, next: NextFunction) {
  try {
    const { messages, fen } = req.body as {
      messages: { role: 'user' | 'assistant'; content: string }[];
      fen?: string | null;
    };

    if (!messages?.length) return res.status(400).json({ error: 'messages required' });

    const history = messages.slice(0, -1);
    const last = messages[messages.length - 1];
    const question = last?.content ?? '';

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    for await (const chunk of llm.streamChat({ fen, question, history })) {
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    next(err);
  }
}

// ── POST /api/chat/supercoach  (data-aware, streaming SSE) ───────────────────
export async function supercoachChat(req: Request, res: Response, next: NextFunction) {
  try {
    const { messages } = req.body as {
      messages: { role: 'user' | 'assistant'; content: string }[];
    };

    if (!messages?.length) return res.status(400).json({ error: 'messages required' });

    // Fetch user's real data to inject into system prompt
    const summary = await dash.getSummary(req.user!.id);

    const history = messages.slice(0, -1);
    const question = messages[messages.length - 1]?.content ?? '';

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    for await (const chunk of llm.streamSupercoachChat({
      question,
      history,
      stats: summary.stats,
      weekPerformance: summary.weekPerformance,
      lastGames: summary.lastGames,
    })) {
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    next(err);
  }
}

// ── POST /api/chat/supercoach/insight  (Today page — single insight) ─────────
export async function supercoachInsight(req: Request, res: Response, next: NextFunction) {
  try {
    const summary = await dash.getSummary(req.user!.id);
    const insight = await llm.generateTodayInsight(
      summary.stats,
      summary.weekPerformance,
      summary.lastGames,
    );
    res.json({ insight });
  } catch (err) {
    next(err);
  }
}

// ── POST /api/chat/supercoach/report  (Report page — 5-section analysis) ─────
export async function supercoachReport(req: Request, res: Response, next: NextFunction) {
  try {
    const summary = await dash.getSummary(req.user!.id);
    const report = await llm.generateReport(
      summary.stats,
      summary.weekPerformance,
      summary.lastGames,
    );
    res.json(report);
  } catch (err) {
    next(err);
  }
}

// ── Legacy compat ─────────────────────────────────────────────────────────────
export async function chatAboutPosition(req: Request, res: Response, next: NextFunction) {
  try {
    const { fen, question, history } = req.body;
    const answer = await llm.chatAboutPosition({ fen, question, history });
    res.json({ answer });
  } catch (err) { next(err); }
}

export async function streamChatAboutPosition(req: Request, res: Response, next: NextFunction) {
  try {
    const { fen, question, history } = req.body;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    for await (const chunk of llm.streamChatAboutPosition({ fen, question, history })) {
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    }
    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) { next(err); }
}
