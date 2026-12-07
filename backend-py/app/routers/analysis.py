from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from ..deps import authenticate
from ..services import analysis as analysis_service

router = APIRouter(prefix="/analysis", dependencies=[Depends(authenticate)])


class PositionBody(BaseModel):
    fen: str
    depth: Optional[int] = 20
    explain: bool = False
    multipv: int = 1


class GameBody(BaseModel):
    pgn: str
    depth: Optional[int] = 12


@router.post("/position")
async def analyze_position(body: PositionBody):
    return await analysis_service.analyze_position(body.fen, body.depth or 20, body.explain, body.multipv)


@router.post("/game")
async def analyze_game(body: GameBody):
    return await analysis_service.analyze_full_game(body.pgn, body.depth or 12)
