'use client';
import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api/client';
import { isValidFen, parsePgn, START_FEN, type Color, type PlyRecord } from '@/lib/chess';
import { useLibraryStore } from '@/store/libraryStore';

export interface GameMeta {
  white: string;
  black: string;
  result: string;
  opening: string | null;
}

export interface LoadedGame {
  startFen: string;
  plies: PlyRecord[];
  meta: GameMeta | null;
  orientation: Color;
}

export type SourceStatus = 'loading' | 'ready' | 'error';

interface Source {
  status: SourceStatus;
  game: LoadedGame | null;
  message: string | null;
}

interface RemoteGame {
  pgn: string;
  opening?: string | null;
}

const BLANK: LoadedGame = { startFen: START_FEN, plies: [], meta: null, orientation: 'white' };

function fromPgn(pgn: string, fallback: Partial<GameMeta>, orientation: Color): LoadedGame | null {
  const parsed = parsePgn(pgn);
  if (!parsed) return null;
  const h = parsed.headers;
  return {
    startFen: parsed.startFen,
    plies: parsed.plies,
    orientation,
    meta: {
      white: h.White ?? fallback.white ?? 'White',
      black: h.Black ?? fallback.black ?? 'Black',
      result: h.Result ?? fallback.result ?? '*',
      opening: h.Opening ?? fallback.opening ?? null,
    },
  };
}

/** Resolves ?game= / ?gameId= (local library, then backend) or ?fen= into a loaded game. */
export function useGameSource(gameId: string | null, fen: string | null): Source {
  const [source, setSource] = useState<Source>({ status: 'loading', game: null, message: null });

  useEffect(() => {
    let alive = true;
    const finish = (next: Source) => {
      if (alive) setSource(next);
    };
    if (gameId) {
      setSource({ status: 'loading', game: null, message: null });
      const local = useLibraryStore.getState().get(gameId);
      if (local) {
        const game = fromPgn(local.pgn, local, local.playerColor ?? 'white');
        finish(game ? { status: 'ready', game, message: null } : { status: 'error', game: BLANK, message: 'This saved game could not be read.' });
      } else {
        apiClient
          .get<RemoteGame>(`/games/${encodeURIComponent(gameId)}`)
          .then((remote) => {
            const game = fromPgn(remote.pgn, { opening: remote.opening ?? null }, 'white');
            finish(game ? { status: 'ready', game, message: null } : { status: 'error', game: BLANK, message: 'The game on the server has an unreadable PGN.' });
          })
          .catch(() => finish({ status: 'error', game: BLANK, message: 'That game was not found on this device or on the server.' }));
      }
    } else if (fen) {
      finish(
        isValidFen(fen)
          ? { status: 'ready', game: { ...BLANK, startFen: fen }, message: null }
          : { status: 'error', game: BLANK, message: 'The FEN in the link is not a legal position.' },
      );
    } else {
      finish({ status: 'ready', game: BLANK, message: null });
    }
    return () => {
      alive = false;
    };
  }, [gameId, fen]);

  return source;
}
