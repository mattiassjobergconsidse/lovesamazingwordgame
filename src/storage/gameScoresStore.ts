import {
  isNewGameBest,
  parseGameScores,
  type GameScores,
  type ScoreKey,
} from "../core/gameScore";
import { getLocalStorage } from "./preferenceMirror";

/** localStorage key of the best mini-game results (NH-11); small, local-only state. */
export const GAME_SCORES_KEY = "lovesamazingwordgame.gameScores";

/**
 * Reads the best mini-game results.
 *
 * @param storage Storage to read from.
 * @returns The scores; empty if there are none or the value is damaged.
 */
export function loadGameScores(
  storage: Storage | null = getLocalStorage(),
): GameScores {
  const raw = storage?.getItem(GAME_SCORES_KEY) ?? null;
  if (raw === null) {
    return {};
  }
  try {
    return parseGameScores(JSON.parse(raw));
  } catch {
    // A hand-edited or corrupt value just means "no scores yet".
    return {};
  }
}

/**
 * Stores a result if it beats the current best of its game.
 *
 * @param key The game.
 * @param value Points, or moves for Memory.
 * @param storage Storage to write to.
 * @returns `true` if the result was stored as the new best.
 */
export function saveGameScore(
  key: ScoreKey,
  value: number,
  storage: Storage | null = getLocalStorage(),
): boolean {
  if (storage === null) {
    return false;
  }
  const scores = loadGameScores(storage);
  if (!isNewGameBest(key, value, scores[key])) {
    return false;
  }
  try {
    storage.setItem(
      GAME_SCORES_KEY,
      JSON.stringify({ ...scores, [key]: value }),
    );
    return true;
  } catch {
    // A full storage only loses a high score, which must not disturb the game.
    return false;
  }
}

/** Removes every stored result, used by "Reset all data" (FR-IO-4). */
export function clearGameScores(
  storage: Storage | null = getLocalStorage(),
): void {
  storage?.removeItem(GAME_SCORES_KEY);
}
