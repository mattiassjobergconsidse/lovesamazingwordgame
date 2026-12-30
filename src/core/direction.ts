import type { Direction, DirectionMode, WordPair, WordSet } from "../types";
import { bossQuestionKind } from "./bossBattle";
import type { Rng } from "./shuffle";

/**
 * Direction of every card where the user forms a word with the keyboard or
 * letter tiles: the word to form is always in language B, the one being learned
 * (FR-TRN-10).
 */
export const TYPING_DIRECTION: Direction = "AtoB";

/** Modes whose every card asks the user to form a word. */
const TYPING_MODES: readonly string[] = ["writing", "hangman", "scramble"];

/**
 * The direction a card is really shown in: cards that ask for a typed word
 * ignore the picked direction (FR-TRN-10). Listening is not listed because the
 * user chooses between picking and typing on the card itself, see
 * `listeningTask` in `listening.ts`.
 *
 * @param mode The training mode.
 * @param isRepeat Whether the card is a re-queued word; a boss asks those in writing.
 * @param picked The direction chosen for this card by {@link pickDirection}.
 */
export function cardDirection(
  mode: string,
  isRepeat: boolean,
  picked: Direction,
): Direction {
  const isTyped =
    TYPING_MODES.includes(mode) ||
    (mode === "boss" && bossQuestionKind(isRepeat) === "writing");
  return isTyped ? TYPING_DIRECTION : picked;
}

/**
 * Chooses the direction for one card (FR-TRN-3).
 *
 * @param mode `random` picks per call; `AtoB` / `BtoA` force a direction.
 * @param rng Injected random source.
 */
export function pickDirection(mode: DirectionMode, rng: Rng): Direction {
  if (mode !== "random") {
    return mode;
  }
  return rng() < 0.5 ? "AtoB" : "BtoA";
}

/** The prompt and answer sides of a pair for one direction. */
export interface CardTerms {
  readonly prompt: string;
  readonly answer: string;
  /** Alternatives accepted for the answer side (FR-SET-7). */
  readonly alternatives: readonly string[];
}

/**
 * Resolves which side of `pair` is the prompt and which is the answer.
 *
 * @param pair The word pair.
 * @param direction `AtoB` prompts with `a` and expects `b`; `BtoA` is the reverse.
 */
export function termsFor(pair: WordPair, direction: Direction): CardTerms {
  if (direction === "AtoB") {
    return { prompt: pair.a, answer: pair.b, alternatives: pair.altB ?? [] };
  }
  return { prompt: pair.b, answer: pair.a, alternatives: pair.altA ?? [] };
}

/** The main answer followed by its alternatives; the first entry is the main term. */
export function acceptedAnswers(terms: CardTerms): readonly string[] {
  return [terms.answer, ...terms.alternatives];
}

/** The voice language tags (NH-2) of the prompt and answer side; `undefined` when the set has none. */
export function speechCodesFor(
  set: Pick<WordSet, "langACode" | "langBCode">,
  direction: Direction,
): {
  readonly prompt: string | undefined;
  readonly answer: string | undefined;
} {
  return direction === "AtoB"
    ? { prompt: set.langACode, answer: set.langBCode }
    : { prompt: set.langBCode, answer: set.langACode };
}
