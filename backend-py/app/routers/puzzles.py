from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from ..deps import authenticate
from ..errors import AppError
from ..services import puzzles as puzzle_service

router = APIRouter(prefix="/puzzles")


class AttemptBody(BaseModel):
    puzzleId: str
    solved: bool
    timeSecs: Optional[int] = 0


@router.get("/daily")
async def daily():
    puzzle = await puzzle_service.get_daily()
    if not puzzle:
        raise AppError("No daily puzzle set", 404)
    return puzzle


@router.get("/random")
async def random_puzzles(limit: int = 10):
    return await puzzle_service.get_random(min(limit, 50))


@router.post("/attempt")
async def attempt(body: AttemptBody, user: dict = Depends(authenticate)):
    return await puzzle_service.record_attempt(user["id"], body.puzzleId, body.solved, body.timeSecs or 0)


@router.get("/{puzzle_id}")
async def get_puzzle(puzzle_id: str):
    return await puzzle_service.get_by_id(puzzle_id)
