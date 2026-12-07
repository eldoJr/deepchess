from typing import Optional

import jwt
from fastapi import Header
from sqlalchemy import select

from .config import settings
from .db.models import User
from .db.session import SessionLocal, as_uuid, to_dict
from .errors import AppError


async def authenticate(authorization: Optional[str] = Header(default=None)) -> dict:
    parts = (authorization or "").split(" ")
    token = parts[1] if len(parts) > 1 else None
    if not token:
        raise AppError("Unauthorized", 401)
    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=["HS256"])
    except Exception:
        raise AppError("Invalid token", 401)
    user_id = as_uuid(payload.get("sub"))
    if user_id is None:
        raise AppError("Invalid token", 401)
    async with SessionLocal() as s:
        row = (
            await s.execute(select(User.id, User.email, User.username).where(User.id == user_id))
        ).mappings().first()
    if not row:
        raise AppError("User not found", 401)
    return to_dict(row)
