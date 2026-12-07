import asyncio
import logging
import re
from typing import AsyncIterator, Dict, List, Optional

import openai
from openai import AsyncOpenAI

from ..config import settings
from ..errors import AppError
from ..utils import js_round
from . import coach

log = logging.getLogger("deepchess.llm")
_client: Optional[AsyncOpenAI] = None


def _get_client() -> AsyncOpenAI:
    global _client
    if _client is None:
        _client = AsyncOpenAI(
            api_key=settings.NVIDIA_API_KEY,
            base_url=settings.NVIDIA_BASE_URL,
            timeout=settings.LLM_TIMEOUT,
            max_retries=2,
        )
    return _client


Message = Dict[str, str]


async def _strip_think(chunks: AsyncIterator[str]) -> AsyncIterator[str]:
    """Drop <think>...</think> blocks some reasoning models put inline in the answer."""
    open_tag, close_tag = "<think>", "</think>"
    buf, thinking = "", False
    async for chunk in chunks:
        buf += chunk
        while True:
            if thinking:
                end = buf.find(close_tag)
                if end == -1:
                    buf = buf[-(len(close_tag) - 1):]  # keep a possible partial closing tag
                    break
                buf, thinking = buf[end + len(close_tag):].lstrip("\n"), False
            else:
                start = buf.find(open_tag)
                if start == -1:
                    keep = 0  # hold back a possible partial opening tag
                    for n in range(min(len(open_tag) - 1, len(buf)), 0, -1):
                        if open_tag.startswith(buf[-n:]):
                            keep = n
                            break
                    if len(buf) > keep:
                        yield buf[: len(buf) - keep]
                    buf = buf[len(buf) - keep:]
                    break
                if start:
                    yield buf[:start]
                buf, thinking = buf[start + len(open_tag):], True
    if buf and not thinking:
        yield buf


async def _stream(
    messages: List[Message],
    system_prompt: Optional[str] = None,
    max_tokens: int = 1024,
    temperature: float = 0.6,
) -> AsyncIterator[str]:
    all_messages = ([{"role": "system", "content": system_prompt}] if system_prompt else []) + messages
    try:
        stream = await _get_client().chat.completions.create(
            model=settings.NVIDIA_MODEL,
            messages=all_messages,
            temperature=temperature,
            top_p=0.95,
            max_tokens=max_tokens,
            stream=True,
            extra_body={"chat_template_kwargs": {"enable_thinking": settings.LLM_THINKING}},
        )

        async def content() -> AsyncIterator[str]:
            async for chunk in stream:
                if chunk.choices and chunk.choices[0].delta.content:
                    yield chunk.choices[0].delta.content

        async for piece in _strip_think(content()):
            yield piece
    except openai.APIStatusError as exc:
        log.error("LLM error %s from model %s: %s", exc.status_code, settings.NVIDIA_MODEL, exc.message)
        hint = " (model retired; set NVIDIA_MODEL)" if exc.status_code in (404, 410) else ""
        raise AppError(f"AI service error {exc.status_code}{hint}", 502)
    except openai.OpenAIError as exc:
        log.error("LLM request failed: %s", exc)
        raise AppError("AI service unavailable, please try again", 502)


async def _collect(
    messages: List[Message],
    system_prompt: Optional[str] = None,
    max_tokens: int = 1024,
    temperature: float = 0.6,
) -> str:
    parts = [c async for c in _stream(messages, system_prompt, max_tokens, temperature)]
    return "".join(parts).strip()


def _history(history: Optional[List[dict]]) -> List[Message]:
    return [{"role": h["role"], "content": h["content"]} for h in (history or [])]


_COACH_RULES = (
    "You are DeepChess, an expert chess coach. Be accurate, concise and educational.\n"
    "Rules: only mention moves that are legal in the given position; never invent moves, pieces or evaluations. "
    "Explain the ideas behind moves (plans, tactics, weaknesses, king safety, piece activity) in plain language, "
    "using standard algebraic notation. If the user asks for a hint or says not to reveal the move, "
    "give only the idea or pattern and do not name the best move."
)


_HINT_RE = re.compile(r"\bhint\b|(don'?t|do not|without|not)\s+(to\s+)?reveal|spoil", re.I)


def _wants_hint(question: str) -> bool:
    return bool(_HINT_RE.search(question or ""))


def _position_prompt(fen: Optional[str], brief: Optional[str] = None) -> str:
    if not fen:
        return _COACH_RULES
    if brief:
        return (
            f"{_COACH_RULES}\n\nCurrent position FEN: {fen}\n"
            f"Verified engine facts (treat as ground truth, do not contradict them):\n{brief}"
        )
    return f"{_COACH_RULES}\n\nCurrent position FEN: {fen}"


# ── Position / general chat ──────────────────────────────────────────────────
async def chat(fen: Optional[str], question: str, history: Optional[List[dict]] = None) -> str:
    brief = await coach.position_brief(fen, reveal=not _wants_hint(question))
    return await _collect(
        _history(history) + [{"role": "user", "content": question}],
        system_prompt=_position_prompt(fen, brief),
    )


async def stream_chat(fen: Optional[str], question: str, history: Optional[List[dict]] = None) -> AsyncIterator[str]:
    brief = await coach.position_brief(fen, reveal=not _wants_hint(question))
    async for piece in _stream(
        _history(history) + [{"role": "user", "content": question}],
        system_prompt=_position_prompt(fen, brief),
    ):
        yield piece


# ── Supercoach ───────────────────────────────────────────────────────────────
def stream_supercoach_chat(
    question: str, history: Optional[List[dict]], stats: dict, week: dict, games: List[dict]
) -> AsyncIterator[str]:
    return _stream(
        _history(history) + [{"role": "user", "content": question}],
        system_prompt=_supercoach_system(stats, week, games),
        temperature=0.65,
    )


async def generate_today_insight(stats: dict, week: dict, games: List[dict]) -> str:
    return await _collect(
        [{"role": "user", "content": "Give me a single sharp coaching insight about my recent performance. 2-3 sentences max. Be direct and specific."}],
        system_prompt=_supercoach_system(stats, week, games),
        max_tokens=200,
        temperature=0.7,
    )


_REPORT_SECTIONS = [
    ("blunders", "Analyze my blunder patterns in 1-2 sentences.", 150),
    ("discipline", "Analyze my training discipline (puzzles, streaks) in 1-2 sentences.", 150),
    ("tactics", "Analyze my tactical performance in 1-2 sentences.", 150),
    ("conversion", "Analyze my conversion rate (winning positions) in 1-2 sentences.", 150),
    ("preparation", "Analyze my opening preparation in 1-2 sentences.", 150),
    ("priority", "What is the single most important thing I should work on this week? One sentence.", 100),
]


async def generate_report(stats: dict, week: dict, games: List[dict]) -> dict:
    system = _supercoach_system(stats, week, games)
    results = await asyncio.gather(
        *(
            _collect([{"role": "user", "content": prompt}], system_prompt=system, max_tokens=tokens, temperature=0.5)
            for _, prompt, tokens in _REPORT_SECTIONS
        )
    )
    return {name: text for (name, _, _), text in zip(_REPORT_SECTIONS, results)}


# ── Analysis helpers ─────────────────────────────────────────────────────────
async def explain_move(fen: str, move: str, eval_delta: int) -> str:
    sign = "+" if eval_delta > 0 else ""
    brief = await coach.position_brief(fen)
    return await _collect(
        [{"role": "user", "content": f"FEN: {fen}\nMove: {move}\nEval delta: {sign}{eval_delta} cp\n\nExplain this move in 2-3 sentences."}],
        system_prompt=_position_prompt(fen, brief),
        max_tokens=256,
        temperature=0.4,
    )


async def generate_game_summary(
    blunders: int, mistakes: int, inaccuracies: int, opening: str, details: str = ""
) -> str:
    prompt = (
        f"Opening: {opening}\nBlunders: {blunders}, Mistakes: {mistakes}, Inaccuracies: {inaccuracies}\n"
        f"{details}\nWrite a 3-4 sentence neutral coaching summary of this game. "
        "Only use the facts above; do not invent moves."
    )
    return await _collect([{"role": "user", "content": prompt}], max_tokens=300, temperature=0.5)


def _supercoach_system(stats: dict, week: dict, games: List[dict]) -> str:
    lines = []
    for i, g in enumerate(games[:5], start=1):
        result = {"win": "Win", "loss": "Loss", "draw": "Draw"}.get(g.get("result"), "Draw" if g["status"] == "draw" else "Loss")
        acc = f"{js_round(g['accuracy'])}% acc" if g.get("accuracy") is not None else "no acc"
        lines.append(f"  {i}. {result} vs {g['botId']} ({g['movesCount']} moves, {acc}, opening: {g['opening']})")
    games_summary = "\n".join(lines)
    delta = stats["eloDeltaWeek"]
    return f"""You are DeepChess Supercoach, a world-class chess coach with access to the player's real performance data.

PLAYER STATS:
- Current Elo: {stats['elo']} ({'+' if delta >= 0 else ''}{delta} this week)
- Puzzle accuracy: {js_round(stats['puzzleAccuracy'])}% ({stats['puzzlesSolved']} solved)
- Day streak: {stats['streakCurrent']} days

THIS WEEK ({week['total']} games):
- Record: {week['wins']}W / {week['losses']}L / {week['draws']}D
- Average accuracy: {week['avgAccuracy']}%

LAST 5 GAMES:
{games_summary or '  No games yet.'}

Your role: analyze this data and give sharp, specific, actionable coaching advice. Be direct. Reference the actual numbers. Don't be generic. If the player asks a question, answer it using their real data."""
