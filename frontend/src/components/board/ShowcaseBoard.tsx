'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import { Chess } from 'chess.js';
import { Board } from '@/components/board/Board';
import { useBoardSize } from '@/hooks/useBoardSize';

/** Morphy vs. Duke of Brunswick and Count Isouard, Paris 1858. */
const OPERA_GAME = [
  'e4', 'e5', 'Nf3', 'd6', 'd4', 'Bg4', 'dxe5', 'Bxf3', 'Qxf3', 'dxe5', 'Bc4', 'Nf6', 'Qb3', 'Qe7',
  'Nc3', 'c6', 'Bg5', 'b5', 'Nxb5', 'cxb5', 'Bxb5+', 'Nbd7', 'O-O-O', 'Rd8', 'Rxd7', 'Rxd7', 'Rd1', 'Qe6',
  'Bxd7+', 'Nxd7', 'Qb8+', 'Nxb8', 'Rd8#',
] as const;

const STEP_MS = 1500;
const HOLD_MS = 3600;

interface Frame {
  fen: string;
  lastMove: [string, string] | null;
}

function buildFrames(): Frame[] {
  const game = new Chess();
  const frames: Frame[] = [{ fen: game.fen(), lastMove: null }];
  for (const san of OPERA_GAME) {
    const move = game.move(san);
    frames.push({ fen: game.fen(), lastMove: [move.from, move.to] });
  }
  return frames;
}

/** Looping, non-interactive board used on the home page. Pauses off-screen. */
export function ShowcaseBoard() {
  const frames = useMemo(buildFrames, []);
  const [index, setIndex] = useState(0);
  const reduced = useReducedMotion() ?? false;
  const visibleRef = useRef<HTMLDivElement>(null);
  const inView = useInView(visibleRef, { amount: 0.3 });
  const [sizeRef, size] = useBoardSize<HTMLDivElement>({ min: 240, max: 580 });

  useEffect(() => {
    if (!inView || reduced) return;
    const last = index === frames.length - 1;
    const id = window.setTimeout(() => setIndex(last ? 0 : index + 1), last ? HOLD_MS : index === 0 ? 1800 : STEP_MS);
    return () => window.clearTimeout(id);
  }, [index, inView, reduced, frames.length]);

  const frame = frames[reduced ? frames.length - 1 : index];
  const moveNo = Math.ceil(index / 2);

  return (
    <figure ref={visibleRef} className="flex w-full flex-col gap-3">
      <div ref={sizeRef} className="aspect-square w-full max-w-[580px]">
        <Board
          fen={frame.fen}
          orientation="white"
          movable="none"
          lastMove={frame.lastMove}
          isInteractive={false}
          boardSize={size}
        />
      </div>
      <figcaption className="flex max-w-[580px] items-baseline justify-between gap-4" style={{ width: size }}>
        <span className="display-serif text-[18px] text-bone-dim">Morphy &ndash; Duke of Brunswick, Paris 1858</span>
        <span className="tnum font-mono text-[12px] text-bone-faint">
          {String(moveNo).padStart(2, '0')} / {String(Math.ceil(OPERA_GAME.length / 2)).padStart(2, '0')}
        </span>
      </figcaption>
    </figure>
  );
}
