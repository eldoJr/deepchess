import type { Request, Response, NextFunction } from 'express';
import { GameService } from '../services/chess/gameService';

const gameService = new GameService();

export async function getGames(req: Request, res: Response, next: NextFunction) {
  try {
    const games = await gameService.getUserGames(req.user!.id);
    res.json(games);
  } catch (err) {
    next(err);
  }
}

export async function getGame(req: Request, res: Response, next: NextFunction) {
  try {
    const game = await gameService.getGame(req.params.id, req.user!.id);
    res.json(game);
  } catch (err) {
    next(err);
  }
}

export async function importPGN(req: Request, res: Response, next: NextFunction) {
  try {
    const { pgn } = req.body;
    const game = await gameService.importFromPGN(pgn, req.user!.id);
    res.status(201).json(game);
  } catch (err) {
    next(err);
  }
}

export async function deleteGame(req: Request, res: Response, next: NextFunction) {
  try {
    await gameService.deleteGame(req.params.id, req.user!.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
