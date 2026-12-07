from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import case, func, select
from sqlalchemy.dialects.sqlite import insert

from ..db.models import Puzzle, PuzzleAttempt, UserStats
from ..db.session import SessionLocal, as_uuid, to_dict, utcnow
from ..errors import AppError


async def get_daily() -> Optional[dict]:
    today = datetime.now(timezone.utc).date()
    async with SessionLocal() as s:
        row = (
            await s.execute(
                select(Puzzle).where(Puzzle.is_daily.is_(True), Puzzle.daily_date == today).limit(1)
            )
        ).scalars().first()
    return _puzzle(row)


async def get_by_id(puzzle_id: str) -> dict:
    pid = as_uuid(puzzle_id)
    row = None
    if pid:
        async with SessionLocal() as s:
            row = (await s.execute(select(Puzzle).where(Puzzle.id == pid))).scalars().first()
    if not row:
        raise AppError("Puzzle not found", 404)
    return _puzzle(row)


async def get_random(limit: int = 10) -> list:
    async with SessionLocal() as s:
        rows = (
            await s.execute(
                select(Puzzle.id, Puzzle.fen, Puzzle.rating, Puzzle.themes)
                .limit(max(limit, 0))
            )
        ).mappings().all()
    return [to_dict(r) for r in rows]


async def record_attempt(user_id: str, puzzle_id: str, solved: bool, time_secs: int) -> dict:
    if not puzzle_id or len(puzzle_id) > 64:
        raise AppError("puzzleId is required", 400)
    pid = puzzle_id
    uid = as_uuid(user_id)
    async with SessionLocal.begin() as s:
        s.add(PuzzleAttempt(user_id=uid, puzzle_id=pid, solved=solved, time_secs=time_secs))
        await s.flush()
        total, solved_count = (
            await s.execute(
                select(
                    func.count(), func.coalesce(func.sum(case((PuzzleAttempt.solved.is_(True), 1), else_=0)), 0)
                ).where(
                    PuzzleAttempt.user_id == uid
                )
            )
        ).one()
        stmt = insert(UserStats).values(
            user_id=uid,
            puzzle_accuracy=solved_count / total * 100,
            puzzles_solved=solved_count,
            updated_at=utcnow(),
        )
        await s.execute(
            stmt.on_conflict_do_update(
                index_elements=[UserStats.user_id],
                set_={
                    "puzzle_accuracy": stmt.excluded.puzzle_accuracy,
                    "puzzles_solved": stmt.excluded.puzzles_solved,
                    "updated_at": utcnow(),
                },
            )
        )
    return {"ok": True}


def _puzzle(row: Optional[Puzzle]) -> Optional[dict]:
    if row is None:
        return None
    return to_dict({c.name: getattr(row, c.name) for c in Puzzle.__table__.columns})
