from fastapi import APIRouter, Depends, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from ..deps import authenticate
from ..services import games as game_service

router = APIRouter(prefix="/games", dependencies=[Depends(authenticate)])


class ImportBody(BaseModel):
    pgn: str


@router.get("")
async def list_games(user: dict = Depends(authenticate)):
    return await game_service.get_user_games(user["id"])


@router.post("/import")
async def import_pgn(body: ImportBody, user: dict = Depends(authenticate)):
    return JSONResponse(await game_service.import_from_pgn(body.pgn, user["id"]), status_code=201)


@router.get("/{game_id}")
async def get_game(game_id: str, user: dict = Depends(authenticate)):
    return await game_service.get_game(game_id, user["id"])


@router.delete("/{game_id}", status_code=204)
async def delete_game(game_id: str, user: dict = Depends(authenticate)):
    await game_service.delete_game(game_id, user["id"])
    return Response(status_code=204)
