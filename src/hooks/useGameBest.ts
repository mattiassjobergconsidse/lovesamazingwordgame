import { useEffect, useState } from "react";
import { isNewGameBest, type ScoreKey } from "../core/gameScore";
import { loadGameScores, saveGameScore } from "../storage/gameScoresStore";

/** How a finished game compares with the best one before it. */
export interface GameBest {
  /** The best result including this game, `null` when there still is none. */
  readonly best: number | null;
  readonly isNewBest: boolean;
}

/**
 * Compares a finished game with the stored best and saves it if it is better.
 *
 * @param key The game.
 * @param value Points, or moves for Memory.
 */
export function useGameBest(key: ScoreKey, value: number): GameBest {
  // Read once, so saving below does not change what this screen compares with.
  const [previous] = useState(() => loadGameScores()[key]);
  const isNewBest = isNewGameBest(key, value, previous);

  useEffect(() => {
    saveGameScore(key, value);
  }, [key, value]);

  return { best: isNewBest ? value : (previous ?? null), isNewBest };
}
