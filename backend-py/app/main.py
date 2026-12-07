import logging

import socketio
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config.origins import origin_regex
from .errors import AppError
from .routers import analysis, auth, bots, chat, dashboard, games, puzzles
from .db.session import init_db
from .services import engine as stockfish
from .sockets import sio

log = logging.getLogger("deepchess")

api = FastAPI(title="DeepChess API", docs_url="/api/docs", openapi_url="/api/openapi.json")

api.add_middleware(
    CORSMiddleware,
    allow_origin_regex=origin_regex(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@api.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    return response


@api.exception_handler(AppError)
async def app_error_handler(_: Request, exc: AppError):
    return JSONResponse({"error": exc.message}, status_code=exc.status)


@api.exception_handler(RequestValidationError)
async def validation_error_handler(_: Request, exc: RequestValidationError):
    first = exc.errors()[0] if exc.errors() else {}
    loc = ".".join(str(p) for p in first.get("loc", []) if p != "body")
    return JSONResponse({"error": f"{loc}: {first.get('msg', 'Invalid request')}".strip(": ")}, status_code=400)


@api.exception_handler(Exception)
async def unhandled_error_handler(_: Request, exc: Exception):
    log.exception("Unhandled error")
    return JSONResponse({"error": getattr(exc, "message", None) or str(exc) or "Internal server error"}, status_code=500)


for r in (auth, games, analysis, chat, bots, dashboard, puzzles):
    api.include_router(r.router, prefix="/api")


@api.get("/api/health")
async def health():
    return {"status": "ok"}


# Socket.IO is served at /socket.io; everything else goes to FastAPI.
app = socketio.ASGIApp(sio, other_asgi_app=api, on_startup=init_db, on_shutdown=stockfish.shutdown)
