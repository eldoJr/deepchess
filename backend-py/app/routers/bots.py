from typing import Optional

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from ..config.bots import BOTS
from ..deps import authenticate
from ..errors import AppError
from ..services import bots as bot_service

router = APIRouter(prefix="/bots")


class CreateGameBody(BaseModel):
    botId: Optional[str] = None
    playerColor: str = "white"


class MoveBody(BaseModel):
    move: str


@router.get("")
async def list_bots():
    return BOTS


@router.get("/games")
async def list_games(user: dict = Depends(authenticate)):
    return await bot_service.get_user_bot_games(user["id"])


@router.post("/games")
async def create_game(body: CreateGameBody, user: dict = Depends(authenticate)):
    if not body.botId:
        raise AppError("botId is required", 400)
    game = await bot_service.create_game(user["id"], body.botId, body.playerColor)
    return JSONResponse(game.model_dump(), status_code=201)


@router.get("/games/{game_id}")
async def get_game(game_id: str, _: dict = Depends(authenticate)):
    game = await bot_service.get_or_load_game(game_id)
    if not game:
        raise AppError("Game not found", 404)
    return game


@router.post("/games/{game_id}/move")
async def make_move(game_id: str, body: MoveBody, user: dict = Depends(authenticate)):
    return await bot_service.make_player_move(game_id, user["id"], body.move)


@router.post("/games/{game_id}/resign")
async def resign(game_id: str, user: dict = Depends(authenticate)):
    game, _ = await bot_service.resign_game(game_id, user["id"])
    return game
