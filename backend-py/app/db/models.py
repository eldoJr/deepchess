import uuid
from datetime import date, datetime, timezone
from typing import List, Optional

from sqlalchemy import JSON, Boolean, Date, DateTime, Float, ForeignKey, Integer, Text, Uuid, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy.types import TypeDecorator


class UTCDateTime(TypeDecorator):
    """SQLite drops tzinfo. Store naive UTC, always hand back tz-aware UTC (so JSON has +00:00)."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: Optional[datetime], dialect):
        if value is None:
            return None
        if value.tzinfo is not None:
            value = value.astimezone(timezone.utc).replace(tzinfo=None)
        return value

    def process_result_value(self, value: Optional[datetime], dialect):
        return value.replace(tzinfo=timezone.utc) if value is not None else None


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


def _pk() -> Mapped[uuid.UUID]:
    return mapped_column(Uuid, primary_key=True, default=uuid.uuid4)


def _fk_user(unique: bool = False) -> Mapped[uuid.UUID]:
    return mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=unique)


def _created() -> Mapped[datetime]:
    return mapped_column(UTCDateTime, default=_now, server_default=text("CURRENT_TIMESTAMP"), nullable=True)


class User(Base):
    __tablename__ = "users"
    id: Mapped[uuid.UUID] = _pk()
    email: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    username: Mapped[str] = mapped_column(Text, nullable=False)
    password: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = _created()


class Game(Base):
    __tablename__ = "games"
    id: Mapped[uuid.UUID] = _pk()
    user_id: Mapped[uuid.UUID] = _fk_user()
    pgn: Mapped[str] = mapped_column(Text, nullable=False)
    white: Mapped[str] = mapped_column(Text, nullable=False)
    black: Mapped[str] = mapped_column(Text, nullable=False)
    result: Mapped[str] = mapped_column(Text, nullable=False)
    opening: Mapped[Optional[str]] = mapped_column(Text)
    date: Mapped[Optional[str]] = mapped_column(Text)
    moves_count: Mapped[Optional[int]] = mapped_column(Integer, default=0)
    accuracy: Mapped[Optional[float]] = mapped_column(Float)
    created_at: Mapped[datetime] = _created()


class Analysis(Base):
    __tablename__ = "analyses"
    id: Mapped[uuid.UUID] = _pk()
    game_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("games.id", ondelete="CASCADE"), nullable=False)
    moves: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    blunders: Mapped[Optional[int]] = mapped_column(Integer, default=0)
    mistakes: Mapped[Optional[int]] = mapped_column(Integer, default=0)
    inaccuracies: Mapped[Optional[int]] = mapped_column(Integer, default=0)
    summary: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = _created()


class BotGame(Base):
    __tablename__ = "bot_games"
    id: Mapped[uuid.UUID] = _pk()
    user_id: Mapped[uuid.UUID] = _fk_user()
    bot_id: Mapped[str] = mapped_column(Text, nullable=False)
    player_color: Mapped[str] = mapped_column(Text, nullable=False, default="white")
    fen: Mapped[str] = mapped_column(Text, nullable=False)
    pgn: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(Text, nullable=False, default="active")
    moves: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    moves_count: Mapped[Optional[int]] = mapped_column(Integer, default=0)
    accuracy: Mapped[Optional[float]] = mapped_column(Float)
    opening: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = _created()
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=_now, server_default=text("CURRENT_TIMESTAMP"), nullable=True)


class UserStats(Base):
    __tablename__ = "user_stats"
    id: Mapped[uuid.UUID] = _pk()
    user_id: Mapped[uuid.UUID] = _fk_user(unique=True)
    elo: Mapped[int] = mapped_column(Integer, nullable=False, default=1200)
    elo_delta_week: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    puzzle_accuracy: Mapped[Optional[float]] = mapped_column(Float, default=0)
    puzzles_solved: Mapped[Optional[int]] = mapped_column(Integer, default=0)
    streak_current: Mapped[Optional[int]] = mapped_column(Integer, default=0)
    streak_last_date: Mapped[Optional[date]] = mapped_column(Date)
    streak_days: Mapped[Optional[List[bool]]] = mapped_column(JSON, default=lambda: [False] * 7)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=_now, server_default=text("CURRENT_TIMESTAMP"), nullable=True)


class Puzzle(Base):
    __tablename__ = "puzzles"
    id: Mapped[uuid.UUID] = _pk()
    fen: Mapped[str] = mapped_column(Text, nullable=False)
    moves: Mapped[List[str]] = mapped_column(JSON, nullable=False)
    rating: Mapped[int] = mapped_column(Integer, nullable=False, default=1500)
    themes: Mapped[Optional[List[str]]] = mapped_column(JSON, default=list)
    is_daily: Mapped[Optional[bool]] = mapped_column(Boolean, default=False)
    daily_date: Mapped[Optional[date]] = mapped_column(Date)
    created_at: Mapped[datetime] = _created()


class PuzzleAttempt(Base):
    __tablename__ = "puzzle_attempts"
    id: Mapped[uuid.UUID] = _pk()
    user_id: Mapped[uuid.UUID] = _fk_user()
    # Text, no FK: the frontend trains on Lichess puzzles, whose ids (e.g. "aB3xY") are not in our puzzles table.
    puzzle_id: Mapped[str] = mapped_column(Text, nullable=False, index=True)
    solved: Mapped[bool] = mapped_column(Boolean, nullable=False)
    time_secs: Mapped[Optional[int]] = mapped_column(Integer)
    created_at: Mapped[datetime] = _created()


class UserActivity(Base):
    __tablename__ = "user_activity"
    id: Mapped[uuid.UUID] = _pk()
    user_id: Mapped[uuid.UUID] = _fk_user(unique=True)
    last_type: Mapped[Optional[str]] = mapped_column(Text)
    last_detail: Mapped[Optional[str]] = mapped_column(Text)
    last_href: Mapped[Optional[str]] = mapped_column(Text)
    last_progress: Mapped[Optional[int]] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=_now, server_default=text("CURRENT_TIMESTAMP"), nullable=True)
