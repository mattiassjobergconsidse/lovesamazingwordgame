import { useEffect, useEffectEvent } from "react";
import type { AnswerResult } from "../types";

/**
 * Reports the verdict of a card once it is known, while the feedback is still on
 * screen (NH-4, NH-12).
 *
 * @param result The verdict, or `null` while the card is unanswered.
 * @param onVerdict Receives the verdict.
 */
export function useVerdict(
  result: AnswerResult | null,
  onVerdict: (result: AnswerResult) => void,
): void {
  const report = useEffectEvent(onVerdict);

  useEffect(() => {
    if (result !== null) {
      report(result);
    }
  }, [result]);
}
