"""Post-game review: engine evaluation of every position, move quality and accuracy."""
import math
from typing import List, Optional

import chess
import chess.engine

from ..errors import AppError
from . import engine

# Win-probability drop (percentage points) thresholds, same scale Lichess uses.
BLUNDER, MISTAKE, INACCURACY = 30.0, 20.0, 10.0


def win_pct(cp: float) -> float:
    """White-POV centipawns -> win probability in percent (Lichess logistic fit)."""
    return 50 + 50 * (2 / (1 + math.exp(-0.00368208 * max(-1000, min(1000, cp)))) - 1)


def move_accuracy(win_before: float, win_after: float) -> float:
    """Accuracy of one move from the mover's win% before/after (Lichess formula)."""
    drop = max(0.0, win_before - win_after)
    return max(0.0, min(100.0, 103.1668 * math.exp(-0.04354 * drop) - 3.1669))


def classify(drop: float, is_best: bool) -> str:
    if drop >= BLUNDER:
        return "blunder"
    if drop >= MISTAKE:
        return "mistake"
    if drop >= INACCURACY:
        return "inaccuracy"
    return "best" if is_best else "good"


async def review(sans: List[str], depth: int = 12, seconds: float = 0.5, start_fen: Optional[str] = None) -> dict:
    """Evaluate each position once and derive per-move loss. Raises AppError if the moves are illegal."""
    board = chess.Board(start_fen) if start_fen else chess.Board()
    steps = []  # (board_before, move, san)
    try:
        for san in sans:
            move = board.parse_san(san)
            steps.append((board.copy(), move, board.san(move)))
            board.push(move)
    except ValueError as exc:
        raise AppError(f"Illegal move in game: {exc}", 400)
    final = board

    # White-POV eval and best move for the position before each move, plus the final position.
    evals: List[int] = []
    bests: List[Optional[chess.Move]] = []
    positions = [b for b, _, _ in steps] + [final]
    async with engine.acquire() as eng:
        await engine.configure(eng, threads=1)
        for pos in positions:
            term = engine.terminal_eval(pos)
            if term is not None or pos.is_game_over():
                evals.append(term or 0)
                bests.append(None)
                continue
            info = await eng.analyse(pos, chess.engine.Limit(depth=depth, time=seconds))
            evals.append(info["score"].white().score(mate_score=engine.MATE_SCORE))
            bests.append(info["pv"][0] if info.get("pv") else None)

    moves = []
    acc = {chess.WHITE: [], chess.BLACK: []}
    counts = {"blunder": 0, "mistake": 0, "inaccuracy": 0}
    for i, (before, move, san) in enumerate(steps):
        color = before.turn
        sign = 1 if color == chess.WHITE else -1
        wb, wa = win_pct(sign * evals[i]), win_pct(sign * evals[i + 1])
        is_best = bests[i] is not None and move == bests[i]
        label = classify(wb - wa, is_best)
        if label in counts:
            counts[label] += 1
        acc[color].append(move_accuracy(wb, wa))
        after = before.copy()
        after.push(move)
        moves.append(
            {
                "move": san,
                "from": chess.square_name(move.from_square),
                "to": chess.square_name(move.to_square),
                "fen": after.fen(),
                "classification": label,
                "evalDelta": sign * (evals[i + 1] - evals[i]),  # centipawns, negative = the mover lost ground
                "eval": evals[i + 1],
                "bestMove": before.san(bests[i]) if bests[i] else None,
            }
        )

    def avg(xs: List[float]) -> Optional[float]:
        return round(sum(xs) / len(xs), 1) if xs else None

    return {
        "moves": moves,
        "blunders": counts["blunder"],
        "mistakes": counts["mistake"],
        "inaccuracies": counts["inaccuracy"],
        "accuracy": {"white": avg(acc[chess.WHITE]), "black": avg(acc[chess.BLACK])},
    }
