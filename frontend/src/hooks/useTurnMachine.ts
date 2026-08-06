'use client';

import { useRef, useState, useCallback } from 'react';

// ─── State machine ────────────────────────────────────────────────────────────

export type TurnState =
  | 'IDLE'
  | 'PLAYER_DRAGGING'
  | 'PLAYER_MOVE_ANIMATING'
  | 'BOARD_SETTLING'
  | 'AI_THINKING'
  | 'AI_MOVE_ANIMATING'
  | 'TURN_COMPLETE';

export type BotDifficulty = 'easy' | 'medium' | 'hard';

// Thinking time ranges per difficulty (ms)
const THINK_RANGES: Record<BotDifficulty, [number, number]> = {
  easy:   [1200, 2200],
  medium: [900,  1800],
  hard:   [600,  1200],
};

// Jitter helper — never returns the same value twice in a row
function randBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function postMoveDelay()    { return randBetween(150, 300); }
function animationDuration(){ return randBetween(350, 450); }
function settleDelay()      { return 150; }

// ─── Hook ─────────────────────────────────────────────────────────────────────

export interface TurnMachineOptions {
  difficulty: BotDifficulty;
  /** Called when the machine is ready for the AI to actually execute its move */
  onExecuteAiMove: (move: string) => void;
  /** Called when the board is fully settled and the player may move */
  onPlayerTurnReady: () => void;
}

export function useTurnMachine({ difficulty, onExecuteAiMove, onPlayerTurnReady }: TurnMachineOptions) {
  const [state, setState] = useState<TurnState>('IDLE');
  const pendingAiMove = useRef<string | null>(null);
  const thinkStart    = useRef<number>(0);
  const timers        = useRef<ReturnType<typeof setTimeout>[]>([]);

  function schedule(fn: () => void, ms: number) {
    const id = setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  }

  function clearAll() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  // ── Player started dragging ──────────────────────────────────────────────
  const onDragStart = useCallback(() => {
    setState('PLAYER_DRAGGING');
  }, []);

  // ── Player dropped piece → animate player move → settle → start AI ──────
  const onPlayerMoveCommitted = useCallback(() => {
    setState('PLAYER_MOVE_ANIMATING');

    schedule(() => {
      setState('BOARD_SETTLING');

      schedule(() => {
        // Board settled — now show "AI thinking" and start the clock
        setState('AI_THINKING');
        thinkStart.current = Date.now();
        pendingAiMove.current = null; // will be set when computation arrives
      }, postMoveDelay());
    }, animationDuration());
  }, []);

  // ── AI computation finished (call this when socket/engine returns move) ──
  // The machine will wait until minimum think time has elapsed before moving.
  const onAiMoveReady = useCallback((move: string) => {
    pendingAiMove.current = move;

    const [minThink, maxThink] = THINK_RANGES[difficulty];
    const targetThink = randBetween(minThink, maxThink);
    const elapsed     = Date.now() - thinkStart.current;
    const remaining   = Math.max(0, targetThink - elapsed);

    schedule(() => {
      if (!pendingAiMove.current) return;
      const aiMove = pendingAiMove.current;
      pendingAiMove.current = null;

      // Small pre-move pause (human hesitation)
      schedule(() => {
        setState('AI_MOVE_ANIMATING');
        onExecuteAiMove(aiMove);

        schedule(() => {
          setState('TURN_COMPLETE');

          // Board settle after AI move
          schedule(() => {
            setState('IDLE');
            onPlayerTurnReady();
          }, settleDelay());
        }, animationDuration());
      }, postMoveDelay());
    }, remaining);
  }, [difficulty, onExecuteAiMove, onPlayerTurnReady]);

  // ── Reset (game over / new game) ─────────────────────────────────────────
  const reset = useCallback(() => {
    clearAll();
    pendingAiMove.current = null;
    setState('IDLE');
  }, []);

  const isPlayerInteractive = state === 'IDLE' || state === 'PLAYER_DRAGGING';
  const isAiThinking        = state === 'AI_THINKING';

  return {
    state,
    isPlayerInteractive,
    isAiThinking,
    onDragStart,
    onPlayerMoveCommitted,
    onAiMoveReady,
    reset,
  };
}
