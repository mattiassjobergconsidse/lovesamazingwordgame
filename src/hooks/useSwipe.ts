import { useRef, type PointerEvent } from "react";
import type { Direction } from "../core/dragonGame";

/** How far a finger has to move to count as a swipe. */
const SWIPE_PX = 22;

/** Pointer handlers to spread on the element that is swiped on. */
export interface SwipeHandlers {
  readonly onPointerDown: (event: PointerEvent) => void;
  readonly onPointerMove: (event: PointerEvent) => void;
  readonly onPointerUp: () => void;
  readonly onPointerCancel: () => void;
  readonly onPointerLeave: () => void;
}

/** Direction of a finger movement, `null` while it is too short to tell. */
function swipeDirection(dx: number, dy: number): Direction | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) {
    return null;
  }
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx > 0 ? "right" : "left";
  }
  return dy > 0 ? "down" : "up";
}

/**
 * Recognises swipes in four directions (NH-20).
 *
 * @param onSwipe Called as soon as the finger has moved far enough, without waiting for it to lift.
 */
export function useSwipe(
  onSwipe: (direction: Direction) => void,
): SwipeHandlers {
  const start = useRef<{ readonly x: number; readonly y: number } | null>(null);
  const end = () => {
    start.current = null;
  };
  return {
    onPointerDown: (event) => {
      start.current = { x: event.clientX, y: event.clientY };
    },
    onPointerMove: (event) => {
      if (start.current === null) {
        return;
      }
      const direction = swipeDirection(
        event.clientX - start.current.x,
        event.clientY - start.current.y,
      );
      if (direction !== null) {
        // Starting over here lets one long movement turn several corners.
        start.current = { x: event.clientX, y: event.clientY };
        onSwipe(direction);
      }
    },
    onPointerUp: end,
    onPointerCancel: end,
    onPointerLeave: end,
  };
}
