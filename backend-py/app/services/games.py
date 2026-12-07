import io

import chess.pgn
from sqlalchemy import delete, select

from ..db.models import Game
from ..db.session import SessionLocal, as_uuid, to_dict
from ..errors import AppError


def parse_pgn(pgn: str) -> chess.pgn.Game:
    game = chess.pgn.read_game(io.StringIO(pgn or ""))
    if game is None:
        raise AppError("Invalid PGN", 400)
    return game


def _full(row: Game) -> dict:
    return to_dict({c.name: getattr(row, c.name) for c in Game.__table__.columns})


async def get_user_games(user_id: str) -> list:
    async with SessionLocal() as s:
        rows = (
            await s.execute(
                select(Game.id, Game.white, Game.black, Game.result, Game.opening, Game.created_at)
                .where(Game.user_id == as_uuid(user_id))
                .order_by(Game.created_at.desc())
            )
        ).mappings().all()
    return [to_dict(r) for r in rows]


async def get_game(game_id: str, user_id: str) -> dict:
    gid = as_uuid(game_id)
    row = None
    if gid:
        async with SessionLocal() as s:
            row = (
                await s.execute(select(Game).where(Game.id == gid, Game.user_id == as_uuid(user_id)))
            ).scalars().first()
    if not row:
        raise AppError("Game not found", 404)
    return _full(row)


async def import_from_pgn(pgn: str, user_id: str) -> dict:
    h = parse_pgn(pgn).headers
    # python-chess fills missing tags with "?" placeholders; store those as absent/Unknown.
    date = h.get("Date")
    date = None if date in (None, "????.??.??") else date
    white = h.get("White", "?")
    black = h.get("Black", "?")
    async with SessionLocal.begin() as s:
        game = Game(
            user_id=as_uuid(user_id),
            pgn=pgn,
            white=white if white != "?" else "Unknown",
            black=black if black != "?" else "Unknown",
            result=h.get("Result", "*"),
            opening=h.get("Opening"),
            date=date,
        )
        s.add(game)
        await s.flush()
        await s.refresh(game)
        return _full(game)


async def delete_game(game_id: str, user_id: str) -> None:
    gid = as_uuid(game_id)
    if gid is None:
        return
    async with SessionLocal.begin() as s:
        await s.execute(delete(Game).where(Game.id == gid, Game.user_id == as_uuid(user_id)))
