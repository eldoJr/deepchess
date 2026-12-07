'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { applyUci, safeChess, turnOf, type Color, type Score } from '@/lib/chess';
import type { Engine } from '@/lib/engine/engine';
import { advantageFor } from '@/lib/training/mining';
import type { ConversionSpot } from '@/lib/training/types';

export const TARGET_PLIES = 20;
/** Advantage (pawns) that must still hold when the plies run out. */
export const HOLD_ADVANTAGE = 2;
/** Advantage (pawns) below which the win has slipped. */
export const SLIP_ADVANTAGE = 0.5;
const ENGINE_MOVETIME = 700;

export type ConversionStatus = 'playing' | 'converted' | 'slipped';

export interface Track {
  /** fens[0] is the start; fens[i] is the position after ply i. */
  fens: string[];
  sans: string[];
  moves: [string, string][];
  /** White-POV score for each position (positions with the user to move inherit the previous one). */
  scores: Score[];
}

export interface ConversionGame {
  track: Track;
  status: ConversionStatus;
  thinking: boolean;
  /** Why a slip ended the game, e.g. "Drawn by stalemate". */
  reason: string | null;
  error: string | null;
  move: (uci: string) => { captured: boolean; check: boolean } | null;
  restart: () => void;
  takeBack: () => void;
}

function startScore(spot: ConversionSpot): Score {
  return { cp: Math.round(spot.advantage * 100) * (spot.playerColor === 'white' ? 1 : -1), mate: null };
}

function startTrack(spot: ConversionSpot): Track {
  return { fens: [spot.fen], sans: [], moves: [], scores: [startScore(spot)] };
}

function extend(track: Track, fen: string, san: string, from: string, to: string, score: Score): Track {
  return {
    fens: [...track.fens, fen],
    sans: [...track.sans, san],
    moves: [...track.moves, [from, to]],
    scores: [...track.scores, score],
  };
}

function top<T>(list: readonly T[]): T {
  return list[list.length - 1];
}

/** Removes plies until it is the user's turn again, undoing at least one ply. */
function popToUser(track: Track, color: Color): Track {
  let n = track.fens.length - 1;
  n = Math.max(0, n - 1);
  while (n > 0 && turnOf(track.fens[n]) !== color) n -= 1;
  return {
    fens: track.fens.slice(0, n + 1),
    sans: track.sans.slice(0, n),
    moves: track.moves.slice(0, n),
    scores: track.scores.slice(0, n + 1),
  };
}

function endReason(fen: string): string | null {
  const c = safeChess(fen);
  if (c.isStalemate()) return 'Drawn by stalemate';
  if (c.isDraw()) return 'Drawn';
  return null;
}

/** State machine for playing a conversion spot against the engine. */
export function useConversionGame(spot: ConversionSpot, engine: Engine | null): ConversionGame {
  const color = spot.playerColor;
  const [track, setTrack] = useState<Track>(() => startTrack(spot));
  const [status, setStatus] = useState<ConversionStatus>('playing');
  const [thinking, setThinking] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const finish = useCallback((result: ConversionStatus, why: string | null = null) => {
    setStatus(result);
    setReason(why);
  }, []);

  useEffect(() => {
    if (!engine || status !== 'playing') return;
    const fen = top(track.fens);
    if (turnOf(fen) === color) return;
    let alive = true;
    setThinking(true);
    setError(null);
    engine
      .search(fen, { movetime: ENGINE_MOVETIME, skill: 20 })
      .then((res) => {
        if (!alive) return;
        setThinking(false);
        const scored: Track = { ...track, scores: [...track.scores.slice(0, -1), res.score] };
        const adv = advantageFor(res.score, color);
        if (adv < SLIP_ADVANTAGE) {
          setTrack(scored);
          finish('slipped', 'The advantage is gone');
          return;
        }
        if (track.sans.length >= TARGET_PLIES && adv >= HOLD_ADVANTAGE) {
          setTrack(scored);
          finish('converted');
          return;
        }
        const reply = res.bestMove ? applyUci(fen, res.bestMove) : null;
        if (!reply) {
          setTrack(scored);
          finish(safeChess(fen).isCheckmate() ? 'converted' : 'slipped', endReason(fen));
          return;
        }
        const next = extend(scored, reply.fen, reply.san, reply.from, reply.to, res.score);
        setTrack(next);
        if (safeChess(reply.fen).isCheckmate()) finish('slipped', 'Checkmated');
        else if (endReason(reply.fen)) finish('slipped', endReason(reply.fen));
        else if (next.sans.length >= TARGET_PLIES && adv >= HOLD_ADVANTAGE) finish('converted');
      })
      .catch(() => {
        if (!alive) return;
        setThinking(false);
        setError('The engine was interrupted. Take back a move or restart to continue.');
      });
    return () => {
      alive = false;
    };
  }, [engine, track, status, color, finish]);

  const move = useCallback(
    (uci: string) => {
      const fen = top(track.fens);
      if (status !== 'playing' || thinking || turnOf(fen) !== color) return null;
      const applied = applyUci(fen, uci);
      if (!applied) return null;
      setTrack(extend(track, applied.fen, applied.san, applied.from, applied.to, top(track.scores)));
      if (safeChess(applied.fen).isCheckmate()) finish('converted');
      else if (endReason(applied.fen)) finish('slipped', endReason(applied.fen));
      return { captured: applied.captured, check: applied.check };
    },
    [track, status, thinking, color, finish],
  );

  const restart = useCallback(() => {
    setTrack(startTrack(spot));
    setStatus('playing');
    setReason(null);
    setError(null);
    setThinking(false);
  }, [spot]);

  const takeBack = useCallback(() => {
    setTrack((t) => popToUser(t, color));
    setStatus('playing');
    setReason(null);
    setError(null);
    setThinking(false);
  }, [color]);

  return useMemo(
    () => ({ track, status, thinking, reason, error, move, restart, takeBack }),
    [track, status, thinking, reason, error, move, restart, takeBack],
  );
}
