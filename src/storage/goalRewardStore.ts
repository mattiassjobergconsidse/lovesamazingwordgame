import { getLocalStorage } from "./preferenceMirror";

/** localStorage key of the day the daily goal last earned a mini-game play (NH-11). */
export const GOAL_REWARD_KEY = "lovesamazingwordgame.goalReward";

/**
 * Reads the day of the latest daily-goal reward.
 *
 * @returns A local date key, or `null` if there was no reward yet.
 */
export function loadGoalRewardDate(
  storage: Storage | null = getLocalStorage(),
): string | null {
  return storage?.getItem(GOAL_REWARD_KEY) ?? null;
}

/**
 * Remembers that today's reward has been given.
 *
 * @param date Local date key of today.
 * @returns `false` if storage is blocked or full. No play may be given then,
 *   because it could not be limited to one a day.
 */
export function saveGoalRewardDate(
  date: string,
  storage: Storage | null = getLocalStorage(),
): boolean {
  if (storage === null) {
    return false;
  }
  try {
    storage.setItem(GOAL_REWARD_KEY, date);
    return true;
  } catch {
    return false;
  }
}
