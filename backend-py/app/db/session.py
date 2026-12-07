import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any, Mapping, Optional

from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from ..config import settings


def _async_url(url: str) -> str:
    """Accept a plain sqlite:/// URL and make it use the async aiosqlite driver."""
    if url.startswith("sqlite:///"):
        return url.replace("sqlite:///", "sqlite+aiosqlite:///", 1)
    return url


DATABASE_URL = _async_url(settings.DATABASE_URL)

if ":memory:" not in DATABASE_URL:
    Path(DATABASE_URL.split(":///", 1)[1]).parent.mkdir(parents=True, exist_ok=True)

engine = create_async_engine(DATABASE_URL)


@event.listens_for(engine.sync_engine, "connect")
def _sqlite_pragmas(dbapi_conn, _record) -> None:
    cur = dbapi_conn.cursor()
    cur.execute("PRAGMA foreign_keys=ON")  # needed for ON DELETE CASCADE
    cur.execute("PRAGMA journal_mode=WAL")  # readers don't block the writer
    cur.execute("PRAGMA synchronous=NORMAL")
    cur.execute("PRAGMA busy_timeout=5000")
    cur.close()


# `SessionLocal()` for reads, `SessionLocal.begin()` for writes (commits on exit).
SessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


async def init_db() -> None:
    """Create tables that don't exist yet. Called once at app startup."""
    from .models import Base

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def as_uuid(value: Any) -> Optional[uuid.UUID]:
    """Parse a UUID from user input; None if malformed (so callers can answer 401/404 instead of 500)."""
    try:
        return value if isinstance(value, uuid.UUID) else uuid.UUID(str(value))
    except (ValueError, AttributeError, TypeError):
        return None


def _json_safe(v: Any) -> Any:
    if isinstance(v, uuid.UUID):
        return str(v)
    if isinstance(v, (datetime, date)):
        return v.isoformat()
    if isinstance(v, Decimal):
        return float(v)
    return v


def to_dict(row: Optional[Mapping[str, Any]]) -> Optional[dict]:
    """Row mapping -> JSON-safe dict with the same snake_case keys the API has always returned."""
    if row is None:
        return None
    return {k: _json_safe(v) for k, v in row.items()}
