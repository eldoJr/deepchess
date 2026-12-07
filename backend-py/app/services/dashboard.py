import asyncio
from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.dialects.sqlite import insert

from ..db.models import BotGame, Puzzle, UserActivity, UserStats
from ..db.session import SessionLocal, as_uuid, to_dict, utcnow
from ..utils import game_outcome, js_round


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def _stats_row(user_id) -> Optional[dict]:
    async with SessionLocal() as s:
        row = (await s.execute(select(UserStats).where(UserStats.user_id == user_id))).scalars().first()
    return to_dict({c.name: getattr(row, c.name) for c in UserStats.__table__.columns}) if row else None


async def _last_games(user_id) -> list:
    async with SessionLocal() as s:
        return (
            await s.execute(
                select(
                    BotGame.id, BotGame.bot_id, BotGame.player_color, BotGame.status,
                    BotGame.moves_count, BotGame.accuracy, BotGame.opening, BotGame.created_at, BotGame.fen,
                )
                .where(BotGame.user_id == user_id)
                .order_by(BotGame.created_at.desc())
                .limit(5)
            )
        ).mappings().all()


async def _activity(user_id):
    async with SessionLocal() as s:
        return (await s.execute(select(UserActivity).where(UserActivity.user_id == user_id))).scalars().first()


async def _daily_puzzle():
    async with SessionLocal() as s:
        return (
            await s.execute(
                select(Puzzle.id, Puzzle.fen, Puzzle.rating, Puzzle.themes)
                .where(Puzzle.is_daily.is_(True), Puzzle.daily_date == _now().date())
                .limit(1)
            )
        ).mappings().first()


async def _week_games(user_id) -> list:
    async with SessionLocal() as s:
        return (
            await s.execute(
                select(BotGame.status, BotGame.player_color, BotGame.accuracy, BotGame.fen).where(
                    BotGame.user_id == user_id,
                    BotGame.status != "active",
                    BotGame.created_at >= _now() - timedelta(days=7),
                )
            )
        ).mappings().all()


async def get_summary(user_id: str) -> dict:
    uid = as_uuid(user_id)
    stats, games, activity, puzzle, week_games = await asyncio.gather(
        _stats_row(uid), _last_games(uid), _activity(uid), _daily_puzzle(), _week_games(uid)
    )

    if not stats:
        async with SessionLocal.begin() as s:
            await s.execute(insert(UserStats).values(user_id=uid).on_conflict_do_nothing(index_elements=[UserStats.user_id]))
        stats = await _stats_row(uid)
    stats = stats or {}

    outcomes = [game_outcome(g["status"], g["player_color"], g["fen"]) for g in week_games]
    total = len(week_games)
    acc_sum = sum(float(g["accuracy"] or 0) for g in week_games)

    return {
        "stats": {
            "elo": stats["elo"] if stats.get("elo") is not None else 1200,
            "eloDeltaWeek": stats.get("elo_delta_week") or 0,
            "puzzleAccuracy": float(stats.get("puzzle_accuracy") or 0),
            "puzzlesSolved": stats.get("puzzles_solved") or 0,
            "streakCurrent": stats.get("streak_current") or 0,
            "streakDays": stats.get("streak_days") or [False] * 7,
        },
        "weekPerformance": {
            "total": total,
            "wins": outcomes.count("win"),
            "losses": outcomes.count("loss"),
            "draws": outcomes.count("draw"),
            "avgAccuracy": js_round(acc_sum / total) if total else 0,
        },
        "lastGames": [
            {
                "id": str(g["id"]),
                "botId": g["bot_id"],
                "playerColor": g["player_color"],
                "status": g["status"],
                "result": game_outcome(g["status"], g["player_color"], g["fen"]),
                "movesCount": g["moves_count"] or 0,
                "accuracy": float(g["accuracy"]) if g["accuracy"] else None,
                "opening": g["opening"] or "—",
                "createdAt": g["created_at"].isoformat() if g["created_at"] else None,
            }
            for g in games
        ],
        "lastActivity": (
            {
                "type": activity.last_type,
                "detail": activity.last_detail,
                "href": activity.last_href,
                "progress": activity.last_progress,
            }
            if activity
            else None
        ),
        "dailyPuzzle": to_dict(puzzle) if puzzle else None,
    }


async def update_activity(user_id: str, payload: dict) -> dict:
    values = {
        "last_type": payload.get("type"),
        "last_detail": payload.get("detail"),
        "last_href": payload.get("href"),
        "last_progress": payload.get("progress"),
    }
    stmt = insert(UserActivity).values(user_id=as_uuid(user_id), **values)
    async with SessionLocal.begin() as s:
        await s.execute(
            stmt.on_conflict_do_update(
                index_elements=[UserActivity.user_id], set_={**values, "updated_at": utcnow()}
            )
        )
    return {"ok": True}


_streak_lock = asyncio.Lock()  # one process, so a lock stops same-day double counting


async def update_streak(user_id: str) -> None:
    uid = as_uuid(user_id)
    async with _streak_lock, SessionLocal.begin() as s:
        stats = (
            await s.execute(select(UserStats).where(UserStats.user_id == uid))
        ).scalars().first()
        today = _now().date()
        last = stats.streak_last_date if stats else None
        if last == today:
            return
        continuing = last == today - timedelta(days=1)
        new_streak = ((stats.streak_current or 0) + 1) if (continuing and stats) else 1
        days = list(stats.streak_days or [False] * 7) if (continuing and stats) else [False] * 7
        days[datetime.now().weekday()] = True  # Monday = 0
        values = {"streak_current": new_streak, "streak_last_date": today, "streak_days": days}
        stmt = insert(UserStats).values(user_id=uid, **values)
        await s.execute(
            stmt.on_conflict_do_update(
                index_elements=[UserStats.user_id], set_={**values, "updated_at": utcnow()}
            )
        )


async def update_elo(user_id: str, delta: int) -> None:
    """Atomic in SQL, so two games finishing at once can't overwrite each other's delta."""
    stmt = insert(UserStats).values(user_id=as_uuid(user_id), elo=1200 + delta, elo_delta_week=delta)
    async with SessionLocal.begin() as s:
        await s.execute(
            stmt.on_conflict_do_update(
                index_elements=[UserStats.user_id],
                set_={
                    "elo": UserStats.elo + delta,
                    "elo_delta_week": func.coalesce(UserStats.elo_delta_week, 0) + delta,
                    "updated_at": utcnow(),
                },
            )
        )
