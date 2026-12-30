import { useEffect, useEffectEvent } from "react";

/** Longest step passed on; a background tab pauses the game instead of skipping ahead. */
const MAX_STEP_MS = 50;

/**
 * Calls `onFrame` before every repaint while `active` is true.
 *
 * @param onFrame Receives the time since the previous frame in ms, at most 50.
 * @param active Whether the loop runs.
 */
export function useAnimationFrame(
  onFrame: (dtMs: number) => void,
  active: boolean,
): void {
  const step = useEffectEvent(onFrame);

  useEffect(() => {
    if (!active) {
      return;
    }
    let previous: number | null = null;
    let id = 0;
    const loop = (time: number) => {
      if (previous !== null) {
        step(Math.min(MAX_STEP_MS, time - previous));
      }
      previous = time;
      id = window.requestAnimationFrame(loop);
    };
    id = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(id);
    };
  }, [active]);
}
