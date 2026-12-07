import logging

from ..errors import AppError
from . import engine, llm, review
from .games import parse_pgn

log = logging.getLogger("deepchess.analysis")
MAX_PLIES = 300


async def analyze_position(fen: str, depth: int, explain: bool = False, multipv: int = 1) -> dict:
    result = await engine.analyse(fen, depth, multipv=multipv)
    if explain:  # optional LLM commentary, off by default (slow and costs tokens)
        try:
            result["explanation"] = await llm.explain_move(fen, result["bestMove"], result["eval"])
        except AppError as exc:
            result["explanation"] = ""
            log.warning("explanation skipped: %s", exc.message)
    return result


async def analyze_full_game(pgn: str, depth: int = 12) -> dict:
    game = parse_pgn(pgn)
    start_fen = game.headers.get("FEN") if game.headers.get("SetUp") == "1" else None
    sans = []
    board = game.board()
    for move in game.mainline_moves():
        sans.append(board.san(move))
        board.push(move)
    if not sans:
        raise AppError("PGN has no moves", 400)
    if len(sans) > MAX_PLIES:
        raise AppError(f"Game too long to analyse (max {MAX_PLIES} plies)", 400)

    result = await review.review(sans, depth=max(6, min(depth, 18)), seconds=1.0, start_fen=start_fen)
    opening = game.headers.get("Opening", "Unknown Opening")
    swings = [
        f"move {i // 2 + 1}{'.' if i % 2 == 0 else '...'} {m['move']} was a {m['classification']} (engine preferred {m['bestMove']})"
        for i, m in enumerate(result["moves"])
        if m["classification"] in ("blunder", "mistake")
    ][:6]
    details = (
        f"Accuracy: White {result['accuracy']['white']}%, Black {result['accuracy']['black']}%.\n"
        + ("Key errors:\n" + "\n".join(swings) + "\n" if swings else "")
    )
    try:
        summary = await llm.generate_game_summary(
            result["blunders"], result["mistakes"], result["inaccuracies"], opening, details
        )
    except AppError as exc:
        summary = ""
        log.warning("game summary skipped: %s", exc.message)
    return {**result, "opening": opening, "summary": summary}
