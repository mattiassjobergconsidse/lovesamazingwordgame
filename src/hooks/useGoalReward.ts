import { useEffect, useEffectEvent } from "react";
import { localDateKey } from "../core/activity";
import { earnsGoalReward, grantUnlock } from "../core/gameUnlock";
import { loadGameUnlock, saveGameUnlock } from "../storage/gameUnlockStore";
import {
  loadGoalRewardDate,
  saveGoalRewardDate,
} from "../storage/goalRewardStore";
import { useLibrary } from "./useLibrary";
import { useSettings } from "./useSettings";

/**
 * Gives one mini-game play a day for reaching the daily goal (NH-11). The play is
 * stored with the answer that reaches the goal, so leaving the session early
 * does not lose it.
 *
 * @param setId The set being practised; the goal counts its answers, as on the home screen.
 * @param onEarned Called when the goal has just earned a play.
 */
export function useGoalReward(setId: string, onEarned: () => void): void {
  const { activity } = useLibrary();
  const { settings } = useSettings();
  const { dailyGoal } = settings;
  const reportEarned = useEffectEvent(onEarned);

  useEffect(() => {
    const now = Date.now();
    const today = localDateKey(now);
    const answeredToday =
      activity.find((day) => day.setId === setId && day.date === today)
        ?.answered ?? 0;
    const earnsNow = earnsGoalReward({
      answeredToday,
      dailyGoal,
      today,
      lastRewardDate: loadGoalRewardDate(),
      hasPendingPlay: loadGameUnlock() !== null,
    });
    if (earnsNow && saveGoalRewardDate(today)) {
      saveGameUnlock(grantUnlock(now));
      reportEarned();
    }
  }, [activity, setId, dailyGoal]);
}
