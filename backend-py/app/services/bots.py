import asyncio
import logging
import random
import uuid
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

import chess
import chess.pgn
from pydantic import BaseModel

from ..config.bots import Bot, get_bot_by_id
from sqlalchemy import select, update

from ..db import models
from ..db.session import SessionLocal, as_uuid, to_dict
from ..errors import AppError
from ..utils import game_outcome, js_round
from . import bot_brain, dashboard, engine, review


class BotGame(BaseModel):
    # Field names are camelCase to keep the JSON identical to the Node API.
    id: str
    botId: str
    userId: str
    fen: str
    pgn: str
    playerColor: str  # white | black
    status: str  # active | checkmate | draw | resigned
    moves: List[str]
    createdAt: str


# In-memory active games (replace with Redis for production)
log = logging.getLogger("deepchess.bots")
_tasks: set = set()  # strong refs so background reviews are not garbage-collected
_active: Dict[str, Tuple[chess.Board, BotGame]] = {}
_locks: Dict[str, asyncio.Lock] = {}


def _lock(game_id: str) -> asyncio.Lock:
    return _locks.setdefault(game_id, asyncio.Lock())


def _pgn(board: chess.Board) -> str:
    """Movetext only, like chess.js pgn() without headers."""
    game = chess.pgn.Game.from_board(board)
    text = game.accept(chess.pgn.StringExporter(headers=False, variations=False, comments=False))
    return text.rsplit(" ", 1)[0] if text.endswith(("*", "1-0", "0-1", "1/2-1/2")) else text


def _apply(board: chess.Board, san: str) -> str:
    """Play a SAN move, return its canonical SAN. Raises ValueError if illegal."""
    move = board.parse_san(san)
    canonical = board.san(move)
    board.push(move)
    return canonical


def _squares(board: chess.Board) -> List[str]:
    """[from, to] squares of the last move played, e.g. ['e7', 'e5'] (what chessground highlights)."""
    if not board.move_stack:
        return []
    m = board.move_stack[-1]
    return [chess.square_name(m.from_square), chess.square_name(m.to_square)]


def last_move_squares(game_id: str) -> List[str]:
    entry = _active.get(game_id)
    return _squares(entry[0]) if entry else []


def _status(board: chess.Board) -> str:
    if board.is_checkmate():
        return "checkmate"
    if board.is_game_over(claim_draw=True):
        return "draw"
    return "active"


async def create_game(user_id: str, bot_id: str, player_color: str) -> BotGame:
    bot = get_bot_by_id(bot_id)
    if not bot:
        raise AppError("Bot not found", 404)
    if player_color not in ("white", "black"):
        raise AppError("playerColor must be 'white' or 'black'", 400)

    board = chess.Board()
    game = BotGame(
        id=str(uuid.uuid4()),
        botId=bot_id,
        userId=user_id,
        fen=board.fen(),
        pgn="",
        playerColor=player_color,
        status="active",
        moves=[],
        createdAt=datetime.now(timezone.utc).isoformat(),
    )
    # If the player is black, the bot (white) moves first
    if player_color == "black":
        first_move = await bot_brain.choose_move(board, bot)
        if first_move:
            game.moves.append(_apply(board, first_move))
            game.fen = board.fen()
            game.pgn = _pgn(board)

    _active[game.id] = (board, game)
    async with SessionLocal.begin() as sess:
        sess.add(
            models.BotGame(
                id=uuid.UUID(game.id),
                user_id=as_uuid(user_id),
                bot_id=bot_id,
                player_color=player_color,
                fen=game.fen,
                pgn=game.pgn,
                status="active",
                moves=game.moves,
                moves_count=len(game.moves),
            )
        )
    return game


async def _entry(game_id: str) -> Tuple[chess.Board, BotGame]:
    entry = _active.get(game_id)
    if entry is None:
        await get_or_load_game(game_id)  # reload from DB, e.g. after a server restart
        entry = _active.get(game_id)
    if entry is None:
        raise AppError("Game not found", 404)
    return entry


def _finish(game: BotGame, board: chess.Board, bot_move: Optional[str], elo_delta: Optional[int] = None) -> dict:
    result = {"game": game, "lastMove": _squares(board)}
    if elo_delta is not None:
        result["eloDelta"] = elo_delta
    if bot_move is not None:
        result["botMove"] = bot_move
    if game.status != "active":
        _active.pop(game.id, None)  # finished games are re-read from the DB on demand
        _locks.pop(game.id, None)
    return result


async def make_player_move(game_id: str, user_id: str, move: str) -> dict:
    async with _lock(game_id):
        board, game = await _entry(game_id)
        if game.userId != user_id:
            raise AppError("Unauthorized", 403)
        if game.status != "active":
            raise AppError("Game is over", 400)

        try:
            game.moves.append(_apply(board, move))
        except ValueError:
            raise AppError("Illegal move", 400)
        game.fen = board.fen()
        game.pgn = _pgn(board)

        if board.is_game_over(claim_draw=True):
            game.status = _status(board)
            delta = await _persist(game)
            return _finish(game, board, None, delta)

        bot = get_bot_by_id(game.botId)
        bot_move = await bot_brain.choose_move(board, bot) if bot else None
        if bot_move:
            game.moves.append(_apply(board, bot_move))
            game.fen = board.fen()
            game.pgn = _pgn(board)
        if board.is_game_over(claim_draw=True):
            game.status = _status(board)

        delta = await _persist(game)
        return _finish(game, board, bot_move, delta)


async def resign_game(game_id: str, user_id: str) -> Tuple[BotGame, Optional[int]]:
    async with _lock(game_id):
        _, game = await _entry(game_id)
        if game.userId != user_id:
            raise AppError("Unauthorized", 403)
        game.status = "resigned"
        delta = await _persist(game)
        _active.pop(game_id, None)
    _locks.pop(game_id, None)
    return game, delta


async def get_or_load_game(game_id: str) -> Optional[BotGame]:
    entry = _active.get(game_id)
    if entry:
        return entry[1]

    gid = as_uuid(game_id)
    if gid is None:
        return None
    async with SessionLocal() as sess:
        row = (await sess.execute(select(models.BotGame).where(models.BotGame.id == gid))).scalars().first()
    data = to_dict({c.name: getattr(row, c.name) for c in models.BotGame.__table__.columns}) if row else None
    if not data:
        return None

    # Prefer replaying the SAN history (keeps full PGN and repetition tracking); fall back to FEN.
    board = chess.Board()
    try:
        for san in data.get("moves") or []:
            board.push_san(san)
    except ValueError:
        board = chess.Board()
        try:
            board.set_fen(data["fen"])
        except ValueError:
            pass

    game = BotGame(
        id=data["id"],
        botId=data["bot_id"],
        userId=data["user_id"],
        fen=data["fen"],
        pgn=data.get("pgn") or "",
        playerColor=data["player_color"],
        status=data["status"],
        moves=data.get("moves") or [],
        createdAt=data["created_at"],
    )
    if game.status == "active":
        _active[game_id] = (board, game)
    return game


async def get_user_bot_games(user_id: str) -> list:
    async with SessionLocal() as sess:
        rows = (
            await sess.execute(
                select(models.BotGame)
                .where(models.BotGame.user_id == as_uuid(user_id))
                .order_by(models.BotGame.created_at.desc())
                .limit(20)
            )
        ).scalars().all()
    return [to_dict({c.name: getattr(r, c.name) for c in models.BotGame.__table__.columns}) for r in rows]


async def _persist(game: BotGame) -> Optional[int]:
    """Save the game; returns the Elo change once it is over, else None."""
    is_over = game.status != "active"
    values = {
        "fen": game.fen,
        "pgn": game.pgn,
        "status": game.status,
        "moves": game.moves,
        "moves_count": len(game.moves),
        "updated_at": datetime.now(timezone.utc),
    }
    async with SessionLocal.begin() as sess:
        await sess.execute(update(models.BotGame).where(models.BotGame.id == uuid.UUID(game.id)).values(**values))

    if is_over:
        # Elo: +15 win, -10 loss, +2 draw
        outcome = game_outcome(game.status, game.playerColor, game.fen)
        delta = {"win": 15, "draw": 2}.get(outcome, -10)
        await dashboard.update_elo(game.userId, delta)
        await dashboard.update_streak(game.userId)
        # Accuracy comes from an engine review, which takes a few seconds, so it runs in the background.
        task = asyncio.create_task(_store_accuracy(game.id, list(game.moves), game.playerColor))
        _tasks.add(task)
        task.add_done_callback(_tasks.discard)
        return delta
    return None


async def _store_accuracy(game_id: str, moves: List[str], player_color: str) -> None:
    try:
        if engine.available():
            result = await review.review(moves, depth=10, seconds=0.3)
            accuracy = result["accuracy"][player_color]
        else:
            accuracy = None
        if accuracy is None:
            accuracy = _estimate_accuracy(moves)  # no engine (or no player moves): rough estimate
        async with SessionLocal.begin() as sess:
            await sess.execute(
                update(models.BotGame).where(models.BotGame.id == uuid.UUID(game_id)).values(accuracy=accuracy)
            )
    except Exception:
        log.exception("Accuracy review failed for game %s", game_id)


def _estimate_accuracy(moves: List[str]) -> int:
    # Fallback heuristic when no engine is available
    return min(js_round(75 + min(len(moves) / 2, 20) + random.random() * 5), 99)
