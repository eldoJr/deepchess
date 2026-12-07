"""Stockfish access through python-chess (UCI): a small pool of long-lived engine processes."""
import asyncio
import logging
import shutil
from contextlib import asynccontextmanager
from typing import AsyncIterator, List, Optional

import chess
import chess.engine

from ..config import settings
from ..errors import AppError

log = logging.getLogger("deepchess.engine")

MAX_DEPTH = 24
MAX_SECONDS = 15.0
PV_LENGTH = 8
MATE_SCORE = 10000

_idle: List[chess.engine.UciProtocol] = []
_created = 0
_sem: Optional[asyncio.Semaphore] = None


def _binary() -> str:
    path = settings.STOCKFISH_PATH or shutil.which("stockfish")
    if not path:
        raise AppError("Stockfish not found. Install it or set STOCKFISH_PATH.", 503)
    return path


def available() -> bool:
    try:
        _binary()
        return True
    except AppError:
        return False


def _semaphore() -> asyncio.Semaphore:
    global _sem
    if _sem is None:
        _sem = asyncio.Semaphore(settings.STOCKFISH_POOL)
    return _sem


@asynccontextmanager
async def acquire() -> AsyncIterator[chess.engine.UciProtocol]:
    """Borrow an engine from the pool (spawns lazily, up to STOCKFISH_POOL processes)."""
    global _created
    sem = _semaphore()
    await sem.acquire()
    engine: Optional[chess.engine.UciProtocol] = None
    healthy = True
    try:
        if _idle:
            engine = _idle.pop()
        else:
            _, engine = await chess.engine.popen_uci(_binary())
            _created += 1
            await engine.configure({"Hash": settings.STOCKFISH_HASH_MB})
        yield engine
    except chess.engine.EngineError:
        healthy = False
        raise
    except asyncio.CancelledError:
        healthy = False  # an interrupted search leaves the engine in an unknown state
        raise
    finally:
        if engine is not None:
            if healthy:
                _idle.append(engine)
            else:
                _created -= 1
                try:
                    await asyncio.shield(engine.quit())
                except Exception:
                    pass
        sem.release()


async def configure(
    engine: chess.engine.UciProtocol, threads: int = 1, elo: Optional[int] = None
) -> None:
    """Full strength unless `elo` is given (UCI_Elo 1320-3190)."""
    opts = {"Threads": threads, "UCI_LimitStrength": elo is not None}
    if elo is not None:
        opts["UCI_Elo"] = max(1320, min(3190, elo))
    await engine.configure(opts)


async def shutdown() -> None:
    global _created
    while _idle:
        eng = _idle.pop()
        try:
            await eng.quit()
        except Exception:
            pass
    _created = 0


def pov_cp(info: chess.engine.InfoDict, color: chess.Color) -> int:
    return info["score"].pov(color).score(mate_score=MATE_SCORE)


def terminal_eval(board: chess.Board) -> Optional[int]:
    """White-POV centipawns for finished games, None if the game goes on."""
    if board.is_checkmate():
        return -MATE_SCORE if board.turn == chess.WHITE else MATE_SCORE
    if board.is_stalemate() or board.is_insufficient_material():
        return 0
    return None


def _pv_san(board: chess.Board, pv: List[chess.Move]) -> List[str]:
    tmp, out = board.copy(), []
    for move in pv[:PV_LENGTH]:
        out.append(tmp.san(move))
        tmp.push(move)
    return out


async def analyse(fen: str, depth: int, multipv: int = 1, seconds: float = MAX_SECONDS) -> dict:
    """Best move, white-POV centipawn score and principal variation(s) (SAN) for a FEN."""
    try:
        board = chess.Board(fen)
    except (ValueError, TypeError):
        raise AppError("Invalid FEN", 400)
    if not board.is_valid():
        raise AppError("Invalid position", 400)
    if board.is_game_over():
        return {
            "bestMove": "", "eval": terminal_eval(board) or 0, "evaluation": terminal_eval(board) or 0,
            "mate": None, "line": [], "lines": [], "depth": 0,
        }

    depth = max(1, min(int(depth), MAX_DEPTH))
    multipv = max(1, min(int(multipv), 5, board.legal_moves.count()))
    async with acquire() as engine:
        await configure(engine, threads=settings.STOCKFISH_THREADS)
        infos = await engine.analyse(board, chess.engine.Limit(depth=depth, time=seconds), multipv=multipv)
    if isinstance(infos, dict):
        infos = [infos]

    lines = []
    for info in infos:
        score = info["score"].white()
        pv = _pv_san(board, info.get("pv", []))
        lines.append({"move": pv[0] if pv else "", "eval": score.score(mate_score=MATE_SCORE),
                      "mate": score.mate(), "line": pv})
    top = lines[0]
    return {
        "bestMove": top["move"],
        "eval": top["eval"],
        "evaluation": top["eval"],
        "mate": top["mate"],
        "line": top["line"],
        "lines": lines,
        "depth": infos[0].get("depth", depth),
    }
