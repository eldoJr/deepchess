import asyncio
import random
import time

import socketio

from .config.origins import is_allowed_origin
from .config.bots import get_bot_by_id
from .errors import AppError
from .services import bots as bot_service

sio = socketio.AsyncServer(
    async_mode="asgi",
    cors_allowed_origins=is_allowed_origin,
)


def _error(exc: Exception) -> dict:
    return {"message": exc.message if isinstance(exc, AppError) else str(exc)}


@sio.on("join:analysis")
async def join_analysis(sid, game_id):
    await sio.enter_room(sid, f"analysis:{game_id}")


@sio.on("analysis:update")
async def analysis_update(sid, data):
    await sio.emit("analysis:result", data, room=f"analysis:{data['gameId']}")


@sio.on("bot:join")
async def bot_join(sid, game_id):
    await sio.enter_room(sid, f"bot:{game_id}")
    # Send current state so a reconnecting client is up to date
    try:
        game = await bot_service.get_or_load_game(game_id)
        if game:
            await sio.emit(
                "bot:state",
                {
                    "fen": game.fen,
                    "moves": game.moves,
                    "status": game.status,
                    "lastMove": bot_service.last_move_squares(game_id),
                },
                to=sid,
            )
    except Exception:
        pass  # non-critical


@sio.on("bot:move")
async def bot_move(sid, data):
    game_id = data["gameId"]
    try:
        started = time.monotonic()
        result = await bot_service.make_player_move(game_id, data["userId"], data["move"])
        game = result["game"]
        bot_move_san = result.get("botMove")

        # Skill-based bot thinking delay (100ms - 2500ms)
        if bot_move_san:
            bot = get_bot_by_id(game.botId)
            skill = bot.skillLevel if bot else 10
            min_ms = 100 + skill * 20
            max_ms = 400 + skill * 100
            # the engine already spent some of that time thinking
            target = (min_ms + random.random() * (max_ms - min_ms)) / 1000
            await asyncio.sleep(max(0.0, target - (time.monotonic() - started)))

        await sio.emit(
            "bot:state",
            {
                "fen": game.fen,
                "moves": game.moves,
                "status": game.status,
                "botMove": bot_move_san,
                "lastMove": result["lastMove"],
            },
            room=f"bot:{game_id}",
        )
        if game.status != "active":
            await sio.emit(
                "bot:gameover",
                {"status": game.status, "pgn": game.pgn, "eloDelta": result.get("eloDelta")},
                room=f"bot:{game_id}",
            )
    except Exception as exc:
        await sio.emit("bot:error", _error(exc), to=sid)


@sio.on("bot:resign")
async def bot_resign(sid, data):
    try:
        game, delta = await bot_service.resign_game(data["gameId"], data["userId"])
        await sio.emit(
            "bot:gameover",
            {"status": "resigned", "pgn": game.pgn, "eloDelta": delta},
            room=f"bot:{data['gameId']}",
        )
    except Exception as exc:
        await sio.emit("bot:error", _error(exc), to=sid)
