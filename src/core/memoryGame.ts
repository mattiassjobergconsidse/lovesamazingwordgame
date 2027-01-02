import type { MascotId } from "../types";
import { GAME_LEVELS, type GameLevel } from "./gameLevel";
import { MASCOT_IDS } from "./mascots";
import { shuffle, type Rng } from "./shuffle";

/** Board sizes the player can choose between, from easy to hard. */
export const MEMORY_LEVELS = GAME_LEVELS;

/** Identifier of one board size. */
export type MemoryLevel = GameLevel;

/** Number of pairs and columns of a board. */
export interface MemoryLayout {
  readonly pairs: number;
  readonly columns: number;
}

/** Every board fills its grid exactly and stays tappable on a 360 px screen. */
export const MEMORY_LAYOUTS: Readonly<Record<MemoryLevel, MemoryLayout>> = {
  easy: { pairs: 6, columns: 4 },
  medium: { pairs: 8, columns: 4 },
  hard: { pairs: 10, columns: 5 },
};

/** One card on the board; `matched` cards stay face up. */
export interface MemoryCard {
  readonly mascot: MascotId;
  readonly matched: boolean;
}

/** Immutable state of a mascot memory game. */
export interface MemoryState {
  readonly cards: readonly MemoryCard[];
  /** Indices currently turned face up and not yet matched (0..2). */
  readonly faceUp: readonly number[];
  /** Number of pairs the user has turned over. */
  readonly moves: number;
  /** Pairs found in a row without a mismatch in between. */
  readonly streak: number;
}

/**
 * Deals a shuffled board.
 *
 * @param rng Injected random source.
 * @param pairCount Number of pairs, at most the number of mascots.
 */
export function createMemoryGame(
  rng: Rng,
  pairCount: number = MEMORY_LAYOUTS.easy.pairs,
): MemoryState {
  const mascots = shuffle(MASCOT_IDS, rng).slice(0, pairCount);
  const cards = shuffle([...mascots, ...mascots], rng).map((mascot) => ({
    mascot,
    matched: false,
  }));
  return { cards, faceUp: [], moves: 0, streak: 0 };
}

/** Whether two cards without a match are showing and wait to be hidden. */
export function hasMismatch(state: MemoryState): boolean {
  return state.faceUp.length === 2;
}

/** Turns a showing mismatch face down again. */
export function hideMismatch(state: MemoryState): MemoryState {
  return hasMismatch(state) ? { ...state, faceUp: [] } : state;
}

/**
 * Turns a card face up. A showing mismatch is hidden first, so the game also
 * works without a timer.
 *
 * @returns The next state; the same state for matched, face-up or unknown cards.
 */
export function flipCard(state: MemoryState, index: number): MemoryState {
  const card = state.cards[index];
  if (card === undefined || card.matched || state.faceUp.includes(index)) {
    return state;
  }
  const faceUp = [...hideMismatch(state).faceUp, index];
  const [first, second] = faceUp;
  if (second === undefined || first === undefined) {
    return { ...state, faceUp };
  }
  const moves = state.moves + 1;
  if (state.cards[first]?.mascot !== card.mascot) {
    return { ...state, faceUp, moves, streak: 0 };
  }
  return {
    cards: state.cards.map((c, i) =>
      i === first || i === second ? { ...c, matched: true } : c,
    ),
    faceUp: [],
    moves,
    streak: state.streak + 1,
  };
}

/** Number of pairs found so far. */
export function pairsFound(state: MemoryState): number {
  return state.cards.filter((card) => card.matched).length / 2;
}

/** Whether every pair has been found. */
export function isMemoryComplete(state: MemoryState): boolean {
  return state.cards.every((card) => card.matched);
}
