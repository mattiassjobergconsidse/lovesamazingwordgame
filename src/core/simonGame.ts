import type { Rng } from "./shuffle";

/** One of the four coloured pads, numbered like the keys 1 to 4 (minus one). */
export type Pad = 0 | 1 | 2 | 3;

/** All pads in display order. */
export const PADS: readonly Pad[] = [0, 1, 2, 3];

/** Reaching this many rounds wins, which keeps a game at about two minutes. */
export const SIMON_MAX_ROUNDS = 10;
/** Mistakes a player can make; the last one ends the game. */
export const SIMON_HEARTS = 3;

/** Points per pad of a repeated pattern. */
const PAD_POINTS = 10;
/** Patterns at least this long are worth double. */
export const BONUS_LENGTH = 6;

/** Pace of the pattern: it starts slowly and gets faster as it grows. */
const FIRST_STEP_MS = 720;
const STEP_SPEED_UP_MS = 35;
const FASTEST_STEP_MS = 420;
/** Constant slow pace for `prefers-reduced-motion`. */
const SLOW_STEP_MS = 1200;

/** Immutable state of a Simon pattern game. */
export interface SimonState {
  /** "showing": the pattern plays; "input": the user repeats it. */
  readonly phase: "showing" | "input" | "over" | "won";
  readonly sequence: readonly Pad[];
  /** Position in the sequence the user has to repeat next. */
  readonly inputIndex: number;
  readonly hearts: number;
  readonly score: number;
  /** Why the pattern is being shown: a new round, or again after a mistake. */
  readonly isRetry: boolean;
}

function randomPad(rng: Rng): Pad {
  return PADS[Math.floor(rng() * PADS.length)] ?? 0;
}

/** Starts a game with a one-pad pattern that is shown first. */
export function startSimon(rng: Rng): SimonState {
  return {
    phase: "showing",
    sequence: [randomPad(rng)],
    inputIndex: 0,
    hearts: SIMON_HEARTS,
    score: 0,
    isRetry: false,
  };
}

/** Called by the UI when the pattern has finished playing; the user's turn begins. */
export function finishShowing(state: SimonState): SimonState {
  return state.phase === "showing"
    ? { ...state, phase: "input", inputIndex: 0 }
    : state;
}

/** Points for repeating a pattern of `length` pads; long patterns count double. */
export function patternPoints(length: number): number {
  return length * PAD_POINTS * (length >= BONUS_LENGTH ? 2 : 1);
}

/**
 * Time from one pad of the pattern to the next.
 *
 * @param length Number of pads in the pattern.
 * @param reducedMotion Use the constant, slow pace.
 */
export function patternStepMs(length: number, reducedMotion: boolean): number {
  return reducedMotion
    ? SLOW_STEP_MS
    : Math.max(
        FASTEST_STEP_MS,
        FIRST_STEP_MS - STEP_SPEED_UP_MS * (length - 1),
      );
}

/**
 * Handles a pad press. A wrong pad costs a heart and shows the same pattern
 * again, or ends the game with the last heart; completing the pattern scores,
 * adds one pad and shows it, or wins after {@link SIMON_MAX_ROUNDS}.
 *
 * @returns The next state; presses outside the input phase are ignored.
 */
export function pressPad(state: SimonState, pad: Pad, rng: Rng): SimonState {
  if (state.phase !== "input") {
    return state;
  }
  if (state.sequence[state.inputIndex] !== pad) {
    const hearts = state.hearts - 1;
    return {
      ...state,
      hearts,
      phase: hearts === 0 ? "over" : "showing",
      inputIndex: 0,
      isRetry: true,
    };
  }
  if (state.inputIndex + 1 < state.sequence.length) {
    return { ...state, inputIndex: state.inputIndex + 1 };
  }
  const score = state.score + patternPoints(state.sequence.length);
  if (state.sequence.length >= SIMON_MAX_ROUNDS) {
    return { ...state, score, phase: "won" };
  }
  return {
    ...state,
    phase: "showing",
    sequence: [...state.sequence, randomPad(rng)],
    inputIndex: 0,
    score,
    isRetry: false,
  };
}

/** Number of patterns the user repeated completely. */
export function roundsCompleted(state: SimonState): number {
  return state.phase === "won"
    ? state.sequence.length
    : state.sequence.length - 1;
}
