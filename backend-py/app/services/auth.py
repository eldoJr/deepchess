import re
import time
from typing import Optional

import jwt

from ..config import settings
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ..db.models import User
from ..db.session import SessionLocal, to_dict
from ..errors import AppError

_UNITS = {"s": 1, "m": 60, "h": 3600, "d": 86400, "w": 604800}


def _parse_duration(value: str) -> int:
    """Parse '7d', '12h', '3600' style durations into seconds."""
    m = re.fullmatch(r"(\d+)\s*([smhdw]?)", value.strip())
    if not m:
        return 7 * 86400
    return int(m.group(1)) * _UNITS.get(m.group(2) or "s", 1)


def _sign(user_id: str) -> str:
    now = int(time.time())
    exp = now + _parse_duration(settings.JWT_EXPIRES_IN)
    return jwt.encode({"sub": user_id, "iat": now, "exp": exp}, settings.JWT_SECRET, algorithm="HS256")


async def register(email: str, password: str, username: Optional[str] = None) -> dict:
    try:
        async with SessionLocal.begin() as s:
            exists = (await s.execute(select(User.id).where(User.email == email))).first()
            if exists:
                raise AppError("Email already in use", 409)
            user = User(email=email, password=password, username=username or email.split("@")[0])
            s.add(user)
            await s.flush()
            data = {"id": str(user.id), "email": user.email, "username": user.username}
    except IntegrityError:  # concurrent registration won the unique-email race
        raise AppError("Email already in use", 409)
    return {"token": _sign(data["id"]), "user": data}


async def login(email: str, password: str) -> dict:
    async with SessionLocal() as s:
        user = (await s.execute(select(User).where(User.email == email))).scalars().first()
    if not user or user.password != password:
        raise AppError("Invalid credentials", 401)
    return {
        "token": _sign(str(user.id)),
        "user": {"id": str(user.id), "email": user.email, "username": user.username},
    }
