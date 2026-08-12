'use client';

import { useMemo, useState, useEffect } from 'react';
import { Chess } from 'chess.js';

const LIGHT = '#f0d9b5';
const DARK = '#b58863';
const HL_LIGHT = '#cdd16f';
const HL_DARK = '#aaa23a';
const SEL_COLOR = 'rgba(20,85,255,0.30)';
const DOT_COLOR = 'rgba(0,0,0,0.20)';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function fenToBoard(fen: string): Record<string, string> {
  try {
    const chess = new Chess(fen);
    const board: Record<string, string> = {};
    for (const rank of RANKS) {
      for (const file of FILES) {
        const sq = `${file}${rank}` as any;
        const piece = chess.get(sq);
        if (piece) board[sq] = `${piece.color}${piece.type.toUpperCase()}`;
      }
    }
    return board;
  } catch {
    return {};
  }
}

export interface PuzzleBoardProps {
  fen: string;
  orientation?: 'white' | 'black';
  lastMove?: [string, string] | null;
  flash?: 'correct' | 'wrong' | null;
  onMove?: (from: string, to: string) => void;
  disabled?: boolean;
}

export function PuzzleBoard({
  fen, orientation = 'white', lastMove, flash, onMove, disabled,
}: PuzzleBoardProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [legalTargets, setLegalTargets] = useState<string[]>([]);

  // Clear selection whenever the position changes (e.g. after opponent reply)
  useEffect(() => {
    setSelected(null);
    setLegalTargets([]);
  }, [fen]);

  const chess = useMemo(() => {
    try { return new Chess(fen); } catch { return new Chess(); }
  }, [fen]);

  const board = useMemo(() => fenToBoard(fen), [fen]);

  const ranks = orientation === 'white' ? RANKS : [...RANKS].reverse();
  const files = orientation === 'white' ? FILES : [...FILES].reverse();

  function handleSquareClick(sq: string) {
    if (disabled) return;

    // If a piece is already selected
    if (selected) {
      if (legalTargets.includes(sq)) {
        onMove?.(selected, sq);
        setSelected(null);
        setLegalTargets([]);
        return;
      }
      // Deselect on same square click
      if (sq === selected) {
        setSelected(null);
        setLegalTargets([]);
        return;
      }
    }

    // Try to select a piece
    const piece = board[sq];
    if (!piece) {
      setSelected(null);
      setLegalTargets([]);
      return;
    }

    const myColor = chess.turn();
    if (!piece.startsWith(myColor)) {
      setSelected(null);
      setLegalTargets([]);
      return;
    }

    const targets = chess
      .moves({ square: sq as any, verbose: true })
      .map((m: any) => m.to as string);

    setSelected(sq);
    setLegalTargets(targets);
  }

  return (
    <div className="relative w-full aspect-square select-none rounded-lg overflow-hidden shadow-2xl">
      {/* Flash overlay */}
      {flash && (
        <div
          className="absolute inset-0 z-30 pointer-events-none"
          style={{
            background: flash === 'correct'
              ? 'rgba(34,197,94,0.35)'
              : 'rgba(239,68,68,0.40)',
          }}
        />
      )}

      <div className="grid grid-cols-8 w-full h-full">
        {ranks.map((rank, ri) =>
          files.map((file, fi) => {
            const sq = `${file}${rank}`;
            // Light square: file index + rank index even (a8=light, b8=dark…)
            const fileIdx = FILES.indexOf(file);
            const rankIdx = RANKS.indexOf(rank);
            const isLight = (fileIdx + rankIdx) % 2 === 0;

            const piece = board[sq];
            const isLastMove = !!lastMove && (lastMove[0] === sq || lastMove[1] === sq);
            const isSelected = selected === sq;
            const isTarget = legalTargets.includes(sq);

            const bg = isLastMove
              ? (isLight ? HL_LIGHT : HL_DARK)
              : (isLight ? LIGHT : DARK);

            // Coordinate labels: rank on leftmost file, file on bottom rank
            const showRank = fi === 0;
            const showFile = ri === ranks.length - 1;

            return (
              <div
                key={sq}
                onClick={() => handleSquareClick(sq)}
                className="relative flex items-center justify-center"
                style={{
                  background: bg,
                  cursor: disabled ? 'default' : 'pointer',
                }}
              >
                {/* Selection highlight */}
                {isSelected && (
                  <div className="absolute inset-0 z-10" style={{ background: SEL_COLOR }} />
                )}

                {/* Coordinate labels */}
                {showRank && (
                  <span
                    className="absolute top-[2px] left-[3px] text-[9px] font-bold font-mono leading-none z-20 pointer-events-none"
                    style={{ color: isLight ? DARK : LIGHT }}
                  >
                    {rank}
                  </span>
                )}
                {showFile && (
                  <span
                    className="absolute bottom-[2px] right-[3px] text-[9px] font-bold font-mono leading-none z-20 pointer-events-none"
                    style={{ color: isLight ? DARK : LIGHT }}
                  >
                    {file}
                  </span>
                )}

                {/* Legal move indicator */}
                {isTarget && (
                  piece
                    ? /* capture ring */
                      <div
                        className="absolute inset-0 z-20 pointer-events-none"
                        style={{
                          background: `radial-gradient(circle, transparent 58%, ${DOT_COLOR} 58%)`,
                        }}
                      />
                    : /* empty square dot */
                      <div
                        className="absolute z-20 rounded-full pointer-events-none"
                        style={{
                          width: '32%',
                          height: '32%',
                          background: DOT_COLOR,
                        }}
                      />
                )}

                {/* Piece image */}
                {piece && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/pieces/${piece}.svg`}
                    alt={piece}
                    className="absolute z-10 pointer-events-none"
                    style={{ width: '88%', height: '88%' }}
                    draggable={false}
                  />
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
