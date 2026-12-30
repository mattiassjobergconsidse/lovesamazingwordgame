import { useEffect, useState } from "react";

/**
 * Becomes true a while after `active` does. Games use it to keep the final
 * picture on screen for a moment before the result replaces it (NH-11).
 *
 * @param active The condition to follow; it is expected to stay true once set.
 * @param delayMs How long to wait.
 */
export function useDelayedFlag(active: boolean, delayMs: number): boolean {
  const [elapsed, setElapsed] = useState(false);

  useEffect(() => {
    if (!active) {
      return;
    }
    const id = window.setTimeout(() => {
      setElapsed(true);
    }, delayMs);
    return () => {
      window.clearTimeout(id);
    };
  }, [active, delayMs]);

  return active && elapsed;
}
