import re

from . import settings

_LOCAL = re.compile(r"^https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$")
_ALLOWED = {o.rstrip("/") for o in [settings.FRONTEND_URL, *settings.CORS_ORIGINS]}


def is_allowed_origin(origin: str, *_) -> bool:
    """Configured origins always; localhost / 127.0.0.1 on any port unless ENV=production."""
    origin = (origin or "").rstrip("/")
    if origin in _ALLOWED:
        return True
    return settings.ENV != "production" and bool(_LOCAL.match(origin))


def origin_regex() -> str:
    """Same rule as a regex, for Starlette's CORSMiddleware."""
    parts = [re.escape(o) for o in sorted(_ALLOWED)]
    if settings.ENV != "production":
        parts.append(r"https?://(localhost|127\.0\.0\.1)(:\d+)?")
    return "^(" + "|".join(parts) + ")$"
