import { parseTriedGames, type GameId } from "../core/gameUnlock";
import { getLocalStorage } from "./preferenceMirror";

/** localStorage key of the games whose free first try has been used (NH-20). */
export const TRIED_GAMES_KEY = "lovesamazingwordgame.triedGames";

/**
 * Reads which games have been tried.
 *
 * @param storage Storage to read from.
 * @returns The games; empty if there are none or the value is damaged.
 */
export function loadTriedGames(
  storage: Storage | null = getLocalStorage(),
): readonly GameId[] {
  const raw = storage?.getItem(TRIED_GAMES_KEY) ?? null;
  if (raw === null) {
    return [];
  }
  try {
    return parseTriedGames(JSON.parse(raw));
  } catch {
    // A hand-edited or corrupt value only gives the free tries back.
    return [];
  }
}

/**
 * Remembers that the free try of a game has been used.
 *
 * @returns `false` if storage is blocked or full; the try then stays free, which is harmless.
 */
export function saveTriedGame(
  game: GameId,
  storage: Storage | null = getLocalStorage(),
): boolean {
  if (storage === null) {
    return false;
  }
  try {
    const tried = new Set([...loadTriedGames(storage), game]);
    storage.setItem(TRIED_GAMES_KEY, JSON.stringify([...tried]));
    return true;
  } catch {
    return false;
  }
}

/** Forgets the used tries, used by "Reset all data" (FR-IO-4). */
export function clearTriedGames(
  storage: Storage | null = getLocalStorage(),
): void {
  storage?.removeItem(TRIED_GAMES_KEY);
}
