'use client';

import { useState, useCallback } from 'react';
import { Chess } from 'chess.js';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const PIECES: Record<string, string> = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};

interface Props {
  fen: string;
  playerColor: 'white' | 'black';
  lastMove: [string, string] | null;
  isInteractive: boolean;
  onMove: (move: string) => void;
}

export function LiveBoard({ fen, playerColor, lastMove, isInteractive, onMove }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [legalSquares, setLegalSquares] = useState<string[]>([]);
  const BOARD_SIZE = 480;
  const SQ = BOARD_SIZE / 8;

  const chess = new Chess();
  try { chess.load(fen); } catch {}

  // Build piece map from FEN
  const pieceMap: Record<string, string> = {};
  chess.board().forEach((row, ri) => {
    row.forEach((sq, fi) => {
      if (!sq) return;
      const key = `${FILES[fi]}${RANKS[ri]}`;
      pieceMap[key] = `${sq.color === 'w' ? 'w' : 'b'}${sq.type.toUpperCase()}`;
    });
  });

  const ranks = playerColor === 'black' ? [...RANKS].reverse() : RANKS;
  const files = playerColor === 'black' ? [...FILES].reverse() : FILES;

  const handleSquareClick = useCallback((square: string) => {
    if (!isInteractive) return;

    if (selected) {
      if (legalSquares.includes(square)) {
        // Attempt move
        const piece = pieceMap[selected];
        const isPromotion = piece === 'wP' && square[1] === '8' || piece === 'bP' && square[1] === '1';
        onMove(isPromotion ? `${selected}${square}q` : `${selected}${square}`);
        setSelected(null);
        setLegalSquares([]);
        return;
      }
      setSelected(null);
      setLegalSquares([]);
    }

    // Select piece
    const piece = pieceMap[square];
    if (!piece) return;
    const isPlayerPiece = playerColor === 'white' ? piece.startsWith('w') : piece.startsWith('b');
    if (!isPlayerPiece) return;

    const moves = chess.moves({ square: square as any, verbose: true });
    setSelected(square);
    setLegalSquares(moves.map((m) => m.to));
  }, [isInteractive, selected, legalSquares, pieceMap, playerColor, chess, onMove]);

  return (
    <div
      className="border border-[#1f1f1f] overflow-hidden select-none"
      style={{ width: BOARD_SIZE, height: BOARD_SIZE }}
    >
      <div className="grid grid-cols-8 w-full h-full">
        {ranks.map((rank, ri) =>
          files.map((file, fi) => {
            const square = `${file}${rank}`;
            const light = ((['a','c','e','g'].includes(file) ? 0 : 1) + (parseInt(rank) % 2)) % 2 === 0;
            const piece = pieceMap[square];
            const isSelected = selected === square;
            const isLegal = legalSquares.includes(square);
            const isLastMove = lastMove && (lastMove[0] === square || lastMove[1] === square);

            let bg = light ? '#f0d9b5' : '#b58863';
            if (isLastMove) bg = light ? '#cdd16f' : '#aaa23a';
            if (isSelected) bg = '#f6f669';

            return (
              <div
                key={square}
                onClick={() => handleSquareClick(square)}
                className="relative flex items-center justify-center"
                style={{ width: SQ, height: SQ, background: bg, cursor: isInteractive ? 'pointer' : 'default' }}
              >
                {/* Coordinate labels */}
                {fi === 0 && (
                  <span className="absolute top-0.5 left-0.5 text-[9px] font-mono font-bold leading-none select-none"
                    style={{ color: light ? '#b58863' : '#f0d9b5' }}>
                    {rank}
                  </span>
                )}
                {ri === 7 && (
                  <span className="absolute bottom-0.5 right-1 text-[9px] font-mono font-bold leading-none select-none"
                    style={{ color: light ? '#b58863' : '#f0d9b5' }}>
                    {file}
                  </span>
                )}

                {/* Legal move dot */}
                {isLegal && !piece && (
                  <div className="w-3 h-3 bg-black/20 rounded-full" />
                )}
                {isLegal && piece && (
                  <div className="absolute inset-0 border-4 border-black/20" />
                )}

                {/* Piece */}
                {piece && (
                  <span className="relative z-10 leading-none select-none"
                    style={{
                      fontSize: SQ * 0.72,
                      filter: piece.startsWith('w')
                        ? 'drop-shadow(0 1px 2px rgba(0,0,0,0.5))'
                        : 'drop-shadow(0 1px 2px rgba(0,0,0,0.9))',
                    }}>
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
