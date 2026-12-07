"""Move selection for the bots, built on Stockfish.

Strength is shaped differently by rating band:
  * < 1320 Elo (Stockfish's UCI_Elo floor): search a few plies with MultiPV, then pick among the
    candidate moves like a weaker human would (plausible moves, occasional blunders).
  * 1320-3190: Stockfish's own UCI_LimitStrength / UCI_Elo calibration, with a time budget.
  * 3200+: full strength, with a little opening variety.
If Stockfish is not installed the bots fall back to a simple heuristic so games still work.
"""
import logging
import math
import random
from typing import Optional

import chess
import chess.engine

from ..config.bots import Bot
from ..errors import AppError
from . import engine

log = logging.getLogger("deepchess.bot")

# rating band -> (search depth, MultiPV, centipawn window of acceptable moves, blunder chance)
_LOW_BANDS = [
    (300, (1, 6, 700, 0.55)),
    (600, (2, 6, 450, 0.30)),
    (1000, (3, 5, 250, 0.10)),
    (1320, (5, 4, 120, 0.02)),
]
_warned = False


def _san(board: chess.Board, move: chess.Move) -> str:
    return board.san(move)


def _heuristic_move(board: chess.Board, bot: Bot) -> Optional[str]:
    """Fallback when Stockfish is unavailable: captures/checks/promotions weighted by skill."""
    moves = [board.san(m) for m in board.legal_moves]
    if not moves:
        return None
    skill = bot.skillLevel
    if random.random() < 1 - skill / 20:
        return random.choice(moves)
    promotions = [m for m in moves if "=" in m]
    checks = [m for m in moves if "+" in m or "#" in m]
    captures = [m for m in moves if "x" in m]
    if promotions and skill >= 10:
        return promotions[0]
    if checks and skill >= 8:
        return random.choice(checks)
    if captures and skill >= 5:
        return random.choice(captures)
    return random.choice(moves)


async def _human_like(board: chess.Board, bot: Bot) -> chess.Move:
    depth, multipv, window, blunder_p = next(b for limit, b in _LOW_BANDS if bot.rating < limit)
    legal = list(board.legal_moves)
    if len(legal) == 1:
        return legal[0]
    async with engine.acquire() as eng:
        await engine.configure(eng, threads=1)
        infos = await eng.analyse(board, chess.engine.Limit(depth=depth, time=0.5), multipv=min(multipv, len(legal)))
    cands = [(i["pv"][0], engine.pov_cp(i, board.turn)) for i in infos if i.get("pv")]
    best = max(cp for _, cp in cands)

    if random.random() < blunder_p:
        return random.choice(legal)  # a plain blunder: any legal move
    near = [(m, cp) for m, cp in cands if best - cp <= window]
    # Prefer better moves inside the window; lower ratings spread more evenly.
    temp = max(window / 2, 1)
    weights = [math.exp(-(best - cp) / temp) for _, cp in near]
    return random.choices([m for m, _ in near], weights=weights, k=1)[0]


async def _strength_limited(board: chess.Board, bot: Bot) -> chess.Move:
    movetime = 0.2 + 0.8 * min(bot.rating, 3200) / 3200  # 0.2s .. 1.0s
    full_strength = bot.rating >= 3200
    async with engine.acquire() as eng:
        await engine.configure(eng, threads=1, elo=None if full_strength else bot.rating)
        limit = chess.engine.Limit(time=movetime, depth=bot.depth if not full_strength else None)
        if full_strength and board.ply() < 10:
            # a touch of opening variety so Nemesis does not play the same game every time
            infos = await eng.analyse(board, limit, multipv=min(3, board.legal_moves.count()))
            cands = [(i["pv"][0], engine.pov_cp(i, board.turn)) for i in infos if i.get("pv")]
            best = max(cp for _, cp in cands)
            return random.choice([m for m, cp in cands if best - cp <= 15])
        result = await eng.play(board, limit)
    return result.move


async def choose_move(board: chess.Board, bot: Bot) -> Optional[str]:
    """Return the bot's reply in SAN, or None if there are no legal moves."""
    global _warned
    if board.is_game_over():
        return None
    try:
        move = await (_human_like(board, bot) if bot.rating < 1320 else _strength_limited(board, bot))
        return _san(board, move)
    except (AppError, chess.engine.EngineError, OSError) as exc:
        if not _warned:
            log.warning("Stockfish unavailable (%s); bots fall back to a heuristic", exc)
            _warned = True
        return _heuristic_move(board, bot)
