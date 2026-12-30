import { useEffect, useEffectEvent } from "react";
import { isPerfectSession } from "../core/trophies";
import type { TrophyId } from "../core/trophyDefinitions";
import type { TrainMode } from "../router";
import type { TrainingView } from "./useTrainingSession";
import { useLibrary } from "./useLibrary";

/** What the trophy check found when a session finished. */
export interface SessionOutcome {
  readonly perfect: boolean;
  /** Newly unlocked trophies in display order. */
  readonly unlocked: readonly TrophyId[];
}

/**
 * Checks the trophy rules once when a training session finishes and reports the
 * new unlocks, which the end screen celebrates (NH-10).
 *
 * @param view The training view; only the `finished` state triggers a check.
 * @param mode The mode being practised.
 * @param onChecked Called once per finished session with its outcome, e.g. so the mascot can comment (NH-12).
 * @throws If used outside the library provider.
 */
export function useTrophyCelebration(
  view: TrainingView,
  mode: TrainMode,
  onChecked: (outcome: SessionOutcome) => void,
): void {
  const { completeSession } = useLibrary();
  const finishedSession = view.status === "finished" ? view.session : null;
  const reportOutcome = useEffectEvent((outcome: SessionOutcome) => {
    onChecked(outcome);
  });

  useEffect(() => {
    if (finishedSession === null) {
      return;
    }
    const perfect = isPerfectSession(finishedSession);
    const unlocked = completeSession({ mode, perfect }, Date.now());
    reportOutcome({ perfect, unlocked });
  }, [finishedSession, completeSession, mode]);
}
