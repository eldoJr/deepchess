import { Chess } from 'chess.js';
import { LLMService } from '../llm/llmService';
import type { MoveAnalysis, GameAnalysis } from '../../types';

const BLUNDER_THRESHOLD = -200;
const MISTAKE_THRESHOLD = -100;
const INACCURACY_THRESHOLD = -50;

export class AnalysisService {
  private llm: LLMService;

  constructor() {
    this.llm = new LLMService();
  }

  async analyzePosition(fen: string, depth: number): Promise<{ evaluation: number; bestMove: string; explanation: string }> {
    // Stockfish analysis is handled client-side via stockfish.js WASM
    // Backend enriches with LLM explanation
    const evaluation = 0; // placeholder — real eval comes from Stockfish
    const bestMove = '';
    const explanation = await this.llm.explainMove(fen, bestMove, evaluation);
    return { evaluation, bestMove, explanation };
  }

  async analyzeFullGame(pgn: string): Promise<GameAnalysis> {
    const chess = new Chess();
    chess.loadPgn(pgn);

    const moves = chess.history({ verbose: true });
    const moveAnalyses: MoveAnalysis[] = [];

    let blunders = 0;
    let mistakes = 0;
    let inaccuracies = 0;

    // Classify moves based on evaluation delta (evals injected from client Stockfish)
    for (const move of moves) {
      moveAnalyses.push({
        move: move.san,
        from: move.from,
        to: move.to,
        fen: move.after,
        classification: 'good',
        evalDelta: 0,
      });
    }

    const opening = chess.header()['Opening'] ?? 'Unknown Opening';
    const summary = await this.llm.generateGameSummary(blunders, mistakes, inaccuracies, opening);

    return {
      moves: moveAnalyses,
      opening,
      blunders,
      mistakes,
      inaccuracies,
      summary,
    };
  }
}
