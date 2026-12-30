import { useCallback, useMemo, useRef } from "react";
import type { AnswerResult } from "../types";
import { useAnswerFeedback } from "./useAnswerFeedback";
import { useMascotReactions } from "./useMascotReactions";
import type { MascotSpeech } from "./useMascotSpeech";

/** Sound, vibration and mascot comments of one session, each at most once per card. */
export interface CardReactions {
  /** Forgets the cards of the previous session; call when a session starts. */
  readonly reset: () => void;
  /** The verdict of a card is on screen. */
  readonly onVerdict: (position: number, result: AnswerResult) => void;
  /** The card is done and the next one follows. */
  readonly onAnswer: (
    position: number,
    result: AnswerResult,
    overridden: boolean,
  ) => void;
  /** Reacts to a whole Matching round. */
  readonly onRound: (results: ReadonlyMap<string, AnswerResult>) => void;
}

/**
 * Reacts to answers at the moment the user sees the verdict (NH-4, NH-12).
 * Cards without a separate verdict (Flashcards) are reacted to when they are answered.
 *
 * @param speech The mascot's speech bubble.
 */
export function useCardReactions(speech: MascotSpeech): CardReactions {
  const giveFeedback = useAnswerFeedback();
  const reactToResult = useMascotReactions(speech);
  const { clear } = speech;
  const reactedPosition = useRef<number | null>(null);

  const react = useCallback(
    (position: number, result: AnswerResult) => {
      reactedPosition.current = position;
      giveFeedback(result);
      reactToResult(result);
    },
    [giveFeedback, reactToResult],
  );

  return useMemo(
    () => ({
      reset: () => {
        reactedPosition.current = null;
      },
      onVerdict: (position, result) => {
        if (reactedPosition.current !== position) {
          react(position, result);
        }
      },
      onAnswer: (position, result, overridden) => {
        if (reactedPosition.current !== position || overridden) {
          react(position, result);
        } else if (result !== "correct") {
          // Comfort for this word must not hang over the next one.
          clear();
        }
      },
      onRound: (results) => {
        giveFeedback(results.values());
        reactToResult(results.values());
      },
    }),
    [react, clear, giveFeedback, reactToResult],
  );
}
