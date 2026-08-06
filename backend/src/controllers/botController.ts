import type { Request, Response, NextFunction } from 'express';
import { BotService } from '../services/chess/botService';
import { BOTS } from '../config/bots';

const botService = new BotService();

export async function listBots(_req: Request, res: Response) {
  res.json(BOTS);
}

export async function createBotGame(req: Request, res: Response, next: NextFunction) {
  try {
    const { botId, playerColor = 'white' } = req.body;
    if (!botId) return res.status(400).json({ error: 'botId is required' });
    const game = await botService.createGame(req.user!.id, botId, playerColor);
    res.status(201).json(game);
  } catch (err: any) {
    console.error('createBotGame error:', err?.message ?? err);
    next(err);
  }
}

export async function makeMove(req: Request, res: Response, next: NextFunction) {
  try {
    const { move } = req.body;
    const result = await botService.makePlayerMove(req.params.gameId, req.user!.id, move);
    res.json(result);
  } catch (err) { next(err); }
}

export async function resignGame(req: Request, res: Response, next: NextFunction) {
  try {
    const game = await botService.resignGame(req.params.gameId, req.user!.id);
    res.json(game);
  } catch (err) { next(err); }
}

export async function getBotGames(req: Request, res: Response, next: NextFunction) {
  try {
    const games = await botService.getUserBotGames(req.user!.id);
    res.json(games);
  } catch (err) { next(err); }
}

export async function getActiveGame(req: Request, res: Response, next: NextFunction) {
  try {
    const game = await botService.getOrLoadGame(req.params.gameId);
    if (!game) return res.status(404).json({ error: 'Game not found' });
    res.json(game);
  } catch (err) { next(err); }
}
