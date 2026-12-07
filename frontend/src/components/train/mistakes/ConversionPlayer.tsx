'use client';
import { useEffect, useRef } from 'react';
import { ArrowLeft, Loader2, RotateCcw, Undo2 } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { Board } from '@/components/board/Board';
import { EvalBar } from '@/components/board/EvalBar';
import { GameMoveList } from '@/components/play/GameMoveList';
import { Button, Meter, Tag } from '@/components/ui';
import { useBoardSize } from '@/hooks/useBoardSize';
import { useSound } from '@/hooks/useSound';
import { turnOf } from '@/lib/chess';
import type { Engine } from '@/lib/engine/engine';
import { advantageFor } from '@/lib/training/mining';
import type { ConversionSpot } from '@/lib/training/types';
import { ConversionResult } from './ConversionResult';
import { HOLD_ADVANTAGE, SLIP_ADVANTAGE, TARGET_PLIES, useConversionGame } from './useConversionGame';
import { Sparkline } from './Sparkline';

interface ConversionPlayerProps {
  spot: ConversionSpot;
  engine: Engine | null;
  onFinished: (converted: boolean) => void;
  onBack: () => void;
}

const BOARD_MAX = 640;

function formatAdvantage(pawns: number): string {
  if (Math.abs(pawns) < 0.005) return '0.00';
  return `${pawns > 0 ? '+' : '\u2212'}${Math.abs(pawns).toFixed(2)}`;
}

/** Plays a squandered-win position out against the engine. */
export function ConversionPlayer({ spot, engine, onFinished, onBack }: ConversionPlayerProps) {
  const game = useConversionGame(spot, engine);
  const { track, status, thinking } = game;
  const { play } = useSound();
  const [boardRef, size] = useBoardSize<HTMLDivElement>({ min: 256, max: BOARD_MAX });
  const color = spot.playerColor;
  const fen = track.fens[track.fens.length - 1];
  const score = track.scores[track.scores.length - 1];
  const advantage = advantageFor(score, color);
  const plies = track.sans.length;
  const remaining = Math.max(0, TARGET_PLIES - plies);
  const userToMove = turnOf(fen) === color;
  const startsBlack = turnOf(spot.fen) === 'black';
  const last = track.moves[track.moves.length - 1] ?? null;

  const callbacks = useRef({ onFinished, play });
  callbacks.current = { onFinished, play };
  useEffect(() => {
    if (status === 'playing') return;
    callbacks.current.play(status === 'converted' ? 'promote' : 'end');
    callbacks.current.onFinished(status === 'converted');
  }, [status]);

  const onMove = (uci: string) => {
    const result = game.move(uci);
    if (result) play(result.check ? 'check' : result.captured ? 'capture' : 'move');
  };

  const sans = startsBlack ? ['\u2026', ...track.sans] : track.sans;
  const trend = track.scores.map((s) => advantageFor(s, color));
  const moveNumber = Math.floor(spot.ply / 2) + 1;

  return (
    <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,712px)_minmax(300px,360px)]">
      <div className="flex items-start gap-4">
        <EvalBar score={score} orientation={color} height={size} />
        <div ref={boardRef} className="relative aspect-square w-full" style={{ maxWidth: BOARD_MAX }}>
          <Board
            fen={fen}
            orientation={color}
            movable={color}
            isInteractive={status === 'playing' && userToMove && !thinking && engine !== null}
            lastMove={last}
            onMove={onMove}
            boardSize={size}
          />
          <AnimatePresence>
            {status !== 'playing' && (
              <ConversionResult
                key={status}
                status={status}
                reason={game.reason}
                plies={plies}
                advantage={advantage}
                onRetry={game.restart}
                onTakeBack={game.takeBack}
                onPickAnother={onBack}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="flex flex-col gap-8">
        <div>
          <Button variant="ghost" size="sm" icon={<ArrowLeft size={14} strokeWidth={1.75} />} onClick={onBack} className="-ml-3">
            All positions
          </Button>
          <div className="mt-4 flex items-center gap-2">
            <span className="eyebrow">Move {moveNumber} · vs {spot.opponent}</span>
            <Tag tone="primary">{`+${spot.advantage.toFixed(1)}`}</Tag>
          </div>
          <p className="display mt-3 text-[30px] text-bone">
            {color === 'white' ? 'White' : 'Black'} <span className="display-serif text-bone-dim">to convert.</span>
          </p>
        </div>

        <div className="border-t border-ink-line pt-5" role="status" aria-live="polite">
          <div className="flex items-end justify-between">
            <div>
              <span className="eyebrow">Plies left</span>
              <p className="display tnum mt-1 text-[44px] text-bone">{remaining}</p>
            </div>
            <div className="text-right">
              <span className="eyebrow">Advantage</span>
              <p className={`display tnum mt-1 text-[44px] ${advantage >= HOLD_ADVANTAGE ? 'text-good' : advantage >= SLIP_ADVANTAGE + 0.5 ? 'text-warn' : 'text-bad'}`}>
                {formatAdvantage(advantage)}
              </p>
            </div>
          </div>
          <Meter value={plies / TARGET_PLIES} label="Plies played" className="mt-4" />
          <p className="mt-4 text-[13px] leading-relaxed text-bone-faint">
            {thinking ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 size={13} strokeWidth={1.75} className="animate-spin" /> Engine is thinking…
              </span>
            ) : game.error ? (
              <span className="text-warn">{game.error}</span>
            ) : engine === null ? (
              'Waiting for the engine to start…'
            ) : (
              `Win the game, or keep +${HOLD_ADVANTAGE.toFixed(1)} for ${TARGET_PLIES} plies. Below +${SLIP_ADVANTAGE.toFixed(1)} the win has slipped.`
            )}
          </p>
        </div>

        <div className="border-t border-ink-line pt-5">
          <span className="eyebrow">Advantage trend</span>
          <div className="mt-3">
            <Sparkline values={trend} guides={[HOLD_ADVANTAGE, SLIP_ADVANTAGE]} label="Advantage over the play-out" />
          </div>
        </div>

        <div className="border-t border-ink-line pt-5">
          <span className="eyebrow">Moves</span>
          <div className="mt-3 flex h-[200px] flex-col border-y border-ink-line">
            <GameMoveList
              moves={sans}
              currentIndex={sans.length - 1}
              startMoveNumber={Number(spot.fen.split(' ')[5] ?? 1)}
              emptyText="Your move."
            />
          </div>
        </div>

        <div className="flex gap-2">
          <Button size="sm" variant="secondary" icon={<Undo2 size={13} strokeWidth={1.75} />} disabled={plies === 0 || thinking} onClick={game.takeBack}>
            Take back
          </Button>
          <Button size="sm" variant="ghost" icon={<RotateCcw size={13} strokeWidth={1.75} />} onClick={game.restart}>
            Restart
          </Button>
        </div>
      </div>
    </div>
  );
}
