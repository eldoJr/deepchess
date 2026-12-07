"""Turns a FEN into verified facts (engine lines, material, phase) the LLM coach can rely on."""
import logging
from collections import OrderedDict
from typing import Optional

import chess

from ..errors import AppError
from . import engine

log = logging.getLogger("deepchess.coach")

_VALUES = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9}
_NAMES = {chess.PAWN: "pawn", chess.KNIGHT: "knight", chess.BISHOP: "bishop", chess.ROOK: "rook", chess.QUEEN: "queen"}
_cache: "OrderedDict[str, str]" = OrderedDict()
_CACHE_SIZE = 128


def _material(board: chess.Board, color: chess.Color) -> int:
    return sum(v * len(board.pieces(pt, color)) for pt, v in _VALUES.items())


def _phase(board: chess.Board) -> str:
    non_pawn = _material(board, chess.WHITE) + _material(board, chess.BLACK) - sum(
        len(board.pieces(chess.PAWN, c)) for c in (chess.WHITE, chess.BLACK)
    )
    if board.fullmove_number <= 10 and non_pawn >= 50:
        return "opening"
    return "endgame" if non_pawn <= 24 else "middlegame"


def _piece_name(piece: Optional[chess.Piece]) -> str:
    return chess.piece_name(piece.piece_type) if piece else "piece"


def _move_facts(board: chess.Board, san: str, reveal: bool = True) -> str:
    """Verified tactical facts about a move, so the LLM does not have to calculate them."""
    move = board.parse_san(san)
    mover = board.piece_at(move.from_square)
    color = board.turn
    facts = []
    captured = board.piece_at(move.to_square)
    if board.is_en_passant(move):
        facts.append("captures a pawn en passant")
    elif captured:
        facts.append(f"captures a {_piece_name(captured)}")
    if move.promotion:
        facts.append(f"promotes to a {chess.piece_name(move.promotion)}")
    if board.is_castling(move):
        facts.append("castles")
    after = board.copy()
    after.push(move)
    if after.is_checkmate():
        facts.append("delivers checkmate")
    elif after.is_check():
        facts.append("gives check")
    if not after.is_game_over():
        facts.append(f"the opponent has {after.legal_moves.count()} legal replies")
    to = move.to_square
    defenders = [f"{_piece_name(after.piece_at(sq))} on {chess.square_name(sq)}" for sq in after.attackers(color, to)]
    attackers = [f"{_piece_name(after.piece_at(sq))} on {chess.square_name(sq)}" for sq in after.attackers(not color, to)]
    if reveal:
        facts.insert(0, f"{_piece_name(mover)} {chess.square_name(move.from_square)}->{chess.square_name(to)}")
        facts.append("destination protected by " + (", ".join(defenders) if defenders else "nothing"))
        facts.append("destination attacked by " + (", ".join(attackers) if attackers else "nothing"))
    return "; ".join(facts)


def _pawns(cp: int) -> str:
    return f"{cp / 100:+.2f}"


def _eval_text(line: dict) -> str:
    if line["mate"] is not None:
        who = "White" if line["mate"] > 0 else "Black"
        return f"mate in {abs(line['mate'])} for {who}"
    return f"{_pawns(line['eval'])} (White's point of view)"


def _describe(cp: int) -> str:
    a = abs(cp)
    side = "White" if cp > 0 else "Black"
    if a < 30:
        return "roughly equal"
    if a < 100:
        return f"slightly better for {side}"
    if a < 250:
        return f"clearly better for {side}"
    if a < 600:
        return f"winning advantage for {side}"
    return f"decisive advantage for {side}"


async def position_brief(fen: Optional[str], depth: int = 14, reveal: bool = True) -> Optional[str]:
    """Engine-verified summary of the position, or None if the FEN is unusable / no engine."""
    if not fen:
        return None
    key = f"{fen}|{depth}|{reveal}"
    if key in _cache:
        _cache.move_to_end(key)
        return _cache[key]
    try:
        board = chess.Board(fen)
        if not board.is_valid():
            return None
        if board.is_game_over():
            result = "checkmate" if board.is_checkmate() else "draw"
            text = f"Board:\n{board}\nThe game is over: {result}."
        else:
            a = await engine.analyse(fen, depth, multipv=3, seconds=3.0)
            wm, bm = _material(board, chess.WHITE), _material(board, chess.BLACK)
            diff = wm - bm
            material = "equal material" if diff == 0 else f"{'White' if diff > 0 else 'Black'} is up {abs(diff)} points of material"
            if reveal:
                lines = "\n".join(
                    f"  {i}. {l['move']}  eval {_eval_text(l)}  line: {' '.join(l['line'][:6])}\n"
                    f"     facts: {_move_facts(board, l['move'])}"
                    for i, l in enumerate(a["lines"], 1)
                )
            else:
                # Hint mode: describe the best move without naming it, its piece or its squares.
                best = a["lines"][0]
                forced = f"; forced mate in {abs(best['mate'])}" if best["mate"] is not None else ""
                lines = f"  The best move {_move_facts(board, best['move'], reveal=False) or 'is a quiet move'}{forced}."
            text = (
                f"Board (uppercase = White, lowercase = Black):\n{board}\n\n"
                f"Side to move: {'White' if board.turn else 'Black'}; move {board.fullmove_number}; phase: {_phase(board)}.\n"
                f"In check: {'yes' if board.is_check() else 'no'}; legal moves: {board.legal_moves.count()}.\n"
                f"Material: {material} (White {wm}, Black {bm}).\n"
                f"Stockfish (depth {a['depth']}): the position is {_describe(a['eval'])}, eval {_eval_text(a)}.\n"
                + ("Best lines:\n" if reveal else "HINT MODE. Write the hint using ONLY the facts below about the best move. Do not name it, its piece or its "
                   "squares, and do not suggest or speculate about any specific move.\n")
                + lines
            )
    except (AppError, ValueError, OSError) as exc:
        log.info("position brief unavailable: %s", exc)
        return None
    _cache[key] = text
    if len(_cache) > _CACHE_SIZE:
        _cache.popitem(last=False)
    return text
