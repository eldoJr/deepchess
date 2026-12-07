import json
import logging
from typing import AsyncIterator, List, Optional

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from ..deps import authenticate
from ..errors import AppError
from ..services import dashboard as dashboard_service
from ..services import llm

log = logging.getLogger("deepchess.chat")
router = APIRouter(prefix="/chat", dependencies=[Depends(authenticate)])


class Msg(BaseModel):
    role: str
    content: str


class ChatBody(BaseModel):
    messages: Optional[List[Msg]] = None
    fen: Optional[str] = None


class PositionBody(BaseModel):
    fen: Optional[str] = None
    question: str
    history: Optional[List[Msg]] = None


async def _sse(chunks: AsyncIterator[str]) -> AsyncIterator[str]:
    try:
        async for chunk in chunks:
            yield f"data: {json.dumps({'content': chunk})}\n\n"
    except Exception as exc:
        # Headers are already sent, so surface the failure inside the stream instead of dropping it.
        log.exception("Chat stream failed")
        message = exc.message if isinstance(exc, AppError) else "The AI coach hit an error."
        yield f"data: {json.dumps({'content': f'⚠ {message}. Please try again.'})}\n\n"
    yield "data: [DONE]\n\n"


def _sse_response(chunks: AsyncIterator[str]) -> StreamingResponse:
    return StreamingResponse(
        _sse(chunks),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )


def _split(body: ChatBody):
    if not body.messages:
        raise AppError("messages required", 400)
    history = [m.model_dump() for m in body.messages[:-1]]
    return history, body.messages[-1].content


@router.post("")
async def chat(body: ChatBody):
    history, question = _split(body)
    return _sse_response(llm.stream_chat(body.fen, question, history))


@router.post("/supercoach")
async def supercoach_chat(body: ChatBody, user: dict = Depends(authenticate)):
    history, question = _split(body)
    summary = await dashboard_service.get_summary(user["id"])
    return _sse_response(
        llm.stream_supercoach_chat(
            question, history, summary["stats"], summary["weekPerformance"], summary["lastGames"]
        )
    )


@router.post("/supercoach/insight")
async def supercoach_insight(user: dict = Depends(authenticate)):
    s = await dashboard_service.get_summary(user["id"])
    return {"insight": await llm.generate_today_insight(s["stats"], s["weekPerformance"], s["lastGames"])}


@router.post("/supercoach/report")
async def supercoach_report(user: dict = Depends(authenticate)):
    s = await dashboard_service.get_summary(user["id"])
    return await llm.generate_report(s["stats"], s["weekPerformance"], s["lastGames"])


# Legacy compat
@router.post("/position")
async def chat_about_position(body: PositionBody):
    history = [m.model_dump() for m in body.history or []]
    return {"answer": await llm.chat(body.fen, body.question, history)}


@router.post("/position/stream")
async def stream_chat_about_position(body: PositionBody):
    history = [m.model_dump() for m in body.history or []]
    return _sse_response(llm.stream_chat(body.fen, body.question, history))
