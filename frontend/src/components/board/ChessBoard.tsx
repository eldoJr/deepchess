'use client';

import { useRef } from 'react';
import { useGameStore } from '@/store/gameStore';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const PIECES: Record<string, string> = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};

const INITIAL_POSITION: Record<string, string> = {
  a8: 'bR', b8: 'bN', c8: 'bB', d8: 'bQ', e8: 'bK', f8: 'bB', g8: 'bN', h8: 'bR',
  a7: 'bP', b7: 'bP', c7: 'bP', d7: 'bP', e7: 'bP', f7: 'bP', g7: 'bP', h7: 'bP',
  a2: 'wP', b2: 'wP', c2: 'wP', d2: 'wP', e2: 'wP', f2: 'wP', g2: 'wP', h2: 'wP',
  a1: 'wR', b1: 'wN', c1: 'wB', d1: 'wQ', e1: 'wK', f1: 'wB', g1: 'wN', h1: 'wR',
};

export function ChessBoard() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { lastMove } = useGameStore();
  const BOARD_SIZE = 480;
  const SQUARE_SIZE = BOARD_SIZE / 8;

  return (
    <div
      ref={containerRef}
      className="border border-surface-border overflow-hidden select-none"
      style={{ width: BOARD_SIZE, height: BOARD_SIZE }}
    >
      <div className="grid grid-cols-8 w-full h-full">
        {RANKS.map((rank, ri) =>
          FILES.map((file, fi) => {
            const square = `${file}${rank}`;
            const light = (ri + fi) % 2 === 0;
            const piece = INITIAL_POSITION[square];
            const isLastMove = lastMove && (lastMove[0] === square || lastMove[1] === square);

            return (
              <div
                key={square}
                className="relative flex items-center justify-center cursor-pointer group"
                style={{
                  width: SQUARE_SIZE,
                  height: SQUARE_SIZE,
                  background: isLastMove
                    ? light ? '#cdd16f' : '#aaa23a'
                    : light ? '#f0d9b5' : '#b58863',
                }}
              >
                {/* Coordinate labels */}
                {fi === 0 && (
                  <span
                    className="absolute top-0.5 left-0.5 text-[9px] font-mono font-bold leading-none"
                    style={{ color: light ? '#b58863' : '#f0d9b5' }}
                  >
                    {rank}
                  </span>
                )}
                {ri === 7 && (
                  <span
                    className="absolute bottom-0.5 right-1 text-[9px] font-mono font-bold leading-none"
                    style={{ color: light ? '#b58863' : '#f0d9b5' }}
                  >
                    {file}
                  </span>
                )}

                {/* Hover highlight */}
                <div className="absolute inset-0 bg-primary opacity-0 group-hover:opacity-20 transition-opacity" />

                {/* Piece */}
                {piece && (
                  <span
                    className="relative z-10 leading-none select-none"
                    style={{
                      fontSize: SQUARE_SIZE * 0.72,
                      filter: piece.startsWith('w')
                        ? 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))'
                        : 'drop-shadow(0 1px 2px rgba(0,0,0,0.8))',
                    }}
                  >
                    {PIECES[piece]}
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
