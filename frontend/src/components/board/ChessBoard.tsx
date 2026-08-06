'use client';

import { useEffect, useRef } from 'react';
import { Chess } from 'chess.js';
import { useGameStore } from '@/store/gameStore';

export function ChessBoard() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { fen, setFen, setLastMove } = useGameStore();

  useEffect(() => {
    // Chessground is initialized here in a real implementation
    // using: new Chessground(containerRef.current, config)
  }, []);

  return (
    <div
      ref={containerRef}
      className="aspect-square w-full max-w-[600px] rounded-lg overflow-hidden shadow-2xl"
      style={{ background: 'linear-gradient(135deg, #b58863 25%, #f0d9b5 25%)' }}
    />
  );
}
