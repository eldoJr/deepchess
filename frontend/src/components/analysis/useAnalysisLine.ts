import { useMemo, useReducer } from 'react';
import { applyUci, START_FEN, turnOf, type PlyRecord } from '@/lib/chess';

interface Snapshot {
  plies: PlyRecord[];
  cursor: number;
}

export interface LineState {
  startFen: string;
  plies: PlyRecord[];
  /** Number of plies applied to the board (0 = start position). */
  cursor: number;
  /** The line replaced by the latest branch, so it can be restored. */
  undo: Snapshot | null;
}

type Action =
  | { type: 'load'; startFen: string; plies: PlyRecord[]; cursor?: number }
  | { type: 'goto'; cursor: number }
  | { type: 'play'; uci: string }
  | { type: 'undo' };

const INITIAL: LineState = { startFen: START_FEN, plies: [], cursor: 0, undo: null };

export function fenAt(state: Pick<LineState, 'startFen' | 'plies'>, cursor: number): string {
  return cursor === 0 ? state.startFen : state.plies[cursor - 1].fenAfter;
}

function reduce(state: LineState, action: Action): LineState {
  switch (action.type) {
    case 'load':
      return { startFen: action.startFen, plies: action.plies, cursor: action.cursor ?? 0, undo: null };
    case 'goto':
      return { ...state, cursor: Math.max(0, Math.min(state.plies.length, action.cursor)) };
    case 'play': {
      const next = state.plies[state.cursor];
      if (next && next.uci === action.uci) return { ...state, cursor: state.cursor + 1 };
      const before = fenAt(state, state.cursor);
      const applied = applyUci(before, action.uci);
      if (!applied) return state;
      const ply: PlyRecord = {
        ply: state.cursor,
        san: applied.san,
        uci: applied.uci,
        from: applied.from,
        to: applied.to,
        color: turnOf(before),
        fenBefore: before,
        fenAfter: applied.fen,
      };
      const branching = state.cursor < state.plies.length;
      return {
        ...state,
        plies: [...state.plies.slice(0, state.cursor), ply],
        cursor: state.cursor + 1,
        undo: branching ? { plies: state.plies, cursor: state.cursor } : state.undo,
      };
    }
    case 'undo':
      return state.undo ? { ...state, plies: state.undo.plies, cursor: state.undo.cursor, undo: null } : state;
  }
}

/** The analysed line: main moves, a cursor, and one-step branch undo. */
export function useAnalysisLine() {
  const [state, dispatch] = useReducer(reduce, INITIAL);
  const actions = useMemo(
    () => ({
      load: (startFen: string, plies: PlyRecord[], cursor?: number) => dispatch({ type: 'load', startFen, plies, cursor }),
      goTo: (cursor: number) => dispatch({ type: 'goto', cursor }),
      play: (uci: string) => dispatch({ type: 'play', uci }),
      undoBranch: () => dispatch({ type: 'undo' }),
    }),
    [],
  );
  return { state, fen: fenAt(state, state.cursor), ...actions };
}
