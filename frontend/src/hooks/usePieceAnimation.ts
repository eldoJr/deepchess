'use client';

import { useCallback } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

/** Position in pixels relative to the board's top-left corner */
export interface PixelPosition {
  x: number;
  y: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

// ─── Utility ──────────────────────────────────────────────────────────────────

/**
 * Convert a square (e.g. "e4") to pixel coordinates relative to board top-left.
 * Accounts for board orientation (flipped for black).
 */
export function squareToPixel(
  square: string,
  squareSize: number,
  flipped: boolean
): PixelPosition {
  const fileIdx = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rankIdx = RANKS.indexOf(square[1] as (typeof RANKS)[number]);

  if (fileIdx === -1 || rankIdx === -1) return { x: 0, y: 0 };

  const col = flipped ? 7 - fileIdx : fileIdx;
  const row = flipped ? 7 - rankIdx : rankIdx;

  return {
    x: col * squareSize,
    y: row * squareSize,
  };
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export interface UsePieceAnimationOptions {
  /** Board size in pixels */
  boardSize: number;
  /** Whether the board is flipped (playing as black) */
  flipped: boolean;
  /** Whether user prefers reduced motion */
  reducedMotion?: boolean;
}

export interface UsePieceAnimationReturn {
  /** Calculate pixel position for a square */
  getPosition: (square: string) => PixelPosition;
  /** Size of one square in pixels */
  squareSize: number;
  /** Whether animations are disabled */
  isReduced: boolean;
}

/**
 * Custom hook to centralize piece position calculation logic.
 * Decouples pixel positioning from game rules.
 * Dynamically recalculates on board size or orientation changes.
 */
export function usePieceAnimation({
  boardSize,
  flipped,
  reducedMotion = false,
}: UsePieceAnimationOptions): UsePieceAnimationReturn {
  const squareSize = boardSize / 8;

  const getPosition = useCallback(
    (square: string): PixelPosition => {
      return squareToPixel(square, squareSize, flipped);
    },
    [squareSize, flipped]
  );

  return {
    getPosition,
    squareSize,
    isReduced: reducedMotion,
  };
}
