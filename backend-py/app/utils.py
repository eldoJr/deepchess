import math


def js_round(x: float) -> int:
    """Math.round semantics (half rounds up), unlike Python's banker's rounding."""
    return int(math.floor(x + 0.5))


def game_outcome(status: str, player_color: str, fen: str) -> str:
    """'win' | 'loss' | 'draw' | 'active' from the player's point of view.

    Checkmate: the side to move in the final FEN is the one that got mated.
    Resignation: only the human can resign, so it is a loss.
    """
    if status == "draw":
        return "draw"
    if status == "resigned":
        return "loss"
    if status == "checkmate":
        parts = (fen or "").split()
        mated = "white" if len(parts) > 1 and parts[1] == "w" else "black"
        return "loss" if mated == player_color else "win"
    return "active"
