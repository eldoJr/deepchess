'use client';

import { Board, type BoardProps } from './Board';
import { useBoardSize } from '@/hooks/useBoardSize';

interface ResponsiveBoardProps extends Omit<BoardProps, 'boardSize'> {
  /** Upper bound in px. Default 720. */
  max?: number;
  min?: number;
  className?: string;
}

/** Board that fills the width of its container (square), snapped to multiples of 8px. */
export function ResponsiveBoard({ max = 720, min = 256, className = '', ...board }: ResponsiveBoardProps) {
  const [ref, size] = useBoardSize<HTMLDivElement>({ min, max });
  return (
    <div ref={ref} className={`aspect-square w-full ${className}`} style={{ maxWidth: max }}>
      <Board {...board} boardSize={size} />
    </div>
  );
}
