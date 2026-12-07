'use client';

import { memo, useEffect, useLayoutEffect, useRef } from 'react';
import { animate, motion, useMotionValue } from 'framer-motion';
import { EASE_EXPO, SPRING_DROP, SPRING_PIECE, SPRING_UI } from '@/lib/motion';

export interface Point {
  x: number;
  y: number;
}

interface Props {
  id: string;
  piece: string;
  square: string;
  from: string | null;
  /** Target top-left of the square, in board pixels. */
  target: Point;
  squareSize: number;
  selected: boolean;
  dragged: boolean;
  reducedMotion: boolean;
  /** Delay (s) for the first-paint entrance. */
  enterDelay: number;
  /** Pointer-release position to start from after a drag-drop. */
  dropFrom: Point | null;
  /** Illegal drop: glide back to the square from this point. Change `key` to replay. */
  returnFrom: { key: number; point: Point } | null;
}

/** Scale of a held piece; drops settle from here so pick-up and set-down match. */
export const HELD_SCALE = 1.04;

/**
 * One chess piece. Position is driven by two motion values animated with a
 * spring (transform only → compositor). A travelling piece lifts slightly
 * above its neighbours and knights arc over the board. Drag-drops settle
 * from the release point with a critically damped spring (no bounce), and
 * illegal drops glide back home.
 */
export const AnimatedPiece = memo(function AnimatedPiece({
  id,
  piece,
  square,
  from,
  target,
  squareSize,
  selected,
  dragged,
  reducedMotion,
  enterDelay,
  dropFrom,
  returnFrom,
}: Props) {
  const x = useMotionValue(target.x);
  const y = useMotionValue(target.y);
  const scale = useMotionValue(1);
  const lift = useMotionValue(0);
  const z = useMotionValue(selected ? 20 : 15);
  const travelling = useRef(false);
  const initialPiece = useRef(piece);
  const { x: tx, y: ty } = target;
  const prevTarget = useRef({ x: tx, y: ty });
  const prevSize = useRef(squareSize);

  // Latest non-positional props, readable from the move effect without re-triggering it.
  const latest = useRef({ from, square, squareSize, dropFrom, returnFrom, reducedMotion, selected });
  useLayoutEffect(() => {
    latest.current = { from, square, squareSize, dropFrom, returnFrom, reducedMotion, selected };
  });

  // Move spring. Re-runs only when the target square (or board scale) changes.
  useLayoutEffect(() => {
    const prev = prevTarget.current;
    if (prev.x === tx && prev.y === ty) return;
    prevTarget.current = { x: tx, y: ty };
    const cfg = latest.current;

    // Resizing the board or reduced motion: snap, never animate.
    if (cfg.reducedMotion || prevSize.current !== cfg.squareSize) {
      prevSize.current = cfg.squareSize;
      x.set(tx);
      y.set(ty);
      return;
    }

    travelling.current = true;
    z.set(30);
    let cancelled = false;
    const settle = (controls: { stop: () => void }[]) => {
      Promise.all(controls).then(() => {
        if (cancelled) return;
        travelling.current = false;
        z.set(latest.current.selected ? 20 : 15);
      });
      return () => {
        cancelled = true;
        controls.forEach((c) => c.stop());
      };
    };

    // Drag-drop: the hand already carried the piece. Settle into the square
    // quickly with no overshoot, and ease the held scale back to rest.
    if (cfg.dropFrom) {
      x.jump(cfg.dropFrom.x);
      y.jump(cfg.dropFrom.y);
      scale.jump(HELD_SCALE);
      return settle([
        animate(x, tx, SPRING_DROP),
        animate(y, ty, SPRING_DROP),
        animate(scale, 1, { duration: 0.22, ease: EASE_EXPO }),
      ]);
    }

    let hop = 0;
    if (cfg.from) {
      const dx = Math.abs(cfg.from.charCodeAt(0) - cfg.square.charCodeAt(0));
      const dy = Math.abs(Number(cfg.from[1]) - Number(cfg.square[1]));
      if (Math.min(dx, dy) === 1 && Math.max(dx, dy) === 2) hop = cfg.squareSize * 0.2;
    }

    // Click or engine move: a gentle lift while travelling, set down softly.
    return settle([
      animate(x, tx, SPRING_PIECE),
      animate(y, ty, SPRING_PIECE),
      animate(scale, [1, 1.05, 1], { duration: 0.5, times: [0, 0.4, 1], ease: EASE_EXPO }),
      ...(hop > 0 ? [animate(lift, [0, -hop, 0], { duration: 0.46, times: [0, 0.45, 1], ease: EASE_EXPO })] : []),
    ]);
  }, [tx, ty, id, x, y, z, scale, lift]);

  // Illegal drop: glide back home from where the piece was released.
  const returnKey = returnFrom?.key;
  const mountReturnKey = useRef(returnKey);
  useLayoutEffect(() => {
    const ret = latest.current.returnFrom;
    // Only react to a new return request, never to one that predates this piece.
    if (returnKey === undefined || !ret || returnKey === mountReturnKey.current) return;
    mountReturnKey.current = returnKey;
    const { x: hx, y: hy } = prevTarget.current;
    if (latest.current.reducedMotion) {
      x.set(hx);
      y.set(hy);
      return;
    }
    x.jump(ret.point.x);
    y.jump(ret.point.y);
    scale.jump(HELD_SCALE);
    z.set(30);
    const controls = [
      animate(x, hx, SPRING_PIECE),
      animate(y, hy, SPRING_PIECE),
      animate(scale, 1, { duration: 0.3, ease: EASE_EXPO }),
    ];
    let cancelled = false;
    Promise.all(controls).then(() => {
      if (!cancelled) z.set(latest.current.selected ? 20 : 15);
    });
    return () => {
      cancelled = true;
      controls.forEach((c) => c.stop());
    };
  }, [returnKey, x, y, z, scale]);

  // Selection lift.
  useEffect(() => {
    if (travelling.current) return;
    z.set(selected ? 20 : 15);
    if (reducedMotion) {
      scale.set(1);
      return;
    }
    const c = animate(scale, selected ? 1.03 : 1, SPRING_UI);
    return () => c.stop();
  }, [selected, reducedMotion, scale, z]);

  const size = squareSize * 0.9;
  const inset = (squareSize - size) / 2;

  return (
    <motion.div
      className="pointer-events-none absolute left-0 top-0 select-none"
      style={{
        x,
        y,
        width: squareSize,
        height: squareSize,
        zIndex: z,
        willChange: 'transform',
      }}
      initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.82 }}
      animate={{
        opacity: 1,
        scale: 1,
        transition: { duration: 0.7, ease: EASE_EXPO, delay: enterDelay },
      }}
      exit={{
        opacity: 0,
        scale: reducedMotion ? 1 : 0.4,
        transition: { duration: 0.26, ease: EASE_EXPO, delay: reducedMotion ? 0 : 0.07 },
      }}
    >
      <motion.div
        className="absolute"
        style={{ left: inset, top: inset, width: size, height: size, scale, y: lift }}
        initial={false}
        animate={{ opacity: dragged ? 0.3 : 1 }}
        transition={{ duration: dragged ? 0.12 : 0.18, ease: EASE_EXPO }}
      >
        <motion.img
          key={piece}
          src={`/pieces/${piece}.svg`}
          alt=""
          draggable={false}
          width={size}
          height={size}
          className="h-full w-full"
          style={{ filter: 'drop-shadow(0 1.5px 1.5px rgba(0,0,0,0.28))' }}
          initial={reducedMotion || piece === initialPiece.current ? false : { scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, ease: EASE_EXPO }}
        />
      </motion.div>
    </motion.div>
  );
});
