import { describe, expect, it } from "vitest";
import {
  MEMORY_LAYOUTS,
  MEMORY_LEVELS,
  createMemoryGame,
  flipCard,
  hasMismatch,
  hideMismatch,
  isMemoryComplete,
  pairsFound,
  type MemoryState,
} from "./memoryGame";

const rng = () => 0.3;

/** Indices of the two cards with the same mascot, and of a card with another one. */
function layout(state: MemoryState) {
  const first = 0;
  const pair = state.cards.findIndex(
    (card, i) => i !== first && card.mascot === state.cards[first]?.mascot,
  );
  const other = state.cards.findIndex(
    (card) => card.mascot !== state.cards[first]?.mascot,
  );
  return { first, pair, other };
}

describe("memory game", () => {
  it("NH-11: deals pairs of mascots, each twice", () => {
    const state = createMemoryGame(rng, 6);
    const counts = new Map<string, number>();
    for (const { mascot } of state.cards) {
      counts.set(mascot, (counts.get(mascot) ?? 0) + 1);
    }
    expect(state.cards).toHaveLength(12);
    expect([...counts.values()].every((count) => count === 2)).toBe(true);
  });

  it("NH-11: is deterministic for a seeded rng", () => {
    expect(createMemoryGame(rng)).toEqual(createMemoryGame(rng));
  });

  it("NH-11: matching cards stay matched and count one move", () => {
    const start = createMemoryGame(rng);
    const { first, pair } = layout(start);
    const state = flipCard(flipCard(start, first), pair);

    expect(state.cards[first]?.matched).toBe(true);
    expect(state.cards[pair]?.matched).toBe(true);
    expect(state.faceUp).toEqual([]);
    expect(state.moves).toBe(1);
  });

  it("NH-11: a mismatch stays face up until hidden", () => {
    const start = createMemoryGame(rng);
    const { first, other } = layout(start);
    const state = flipCard(flipCard(start, first), other);

    expect(hasMismatch(state)).toBe(true);
    expect(state.moves).toBe(1);
    expect(hideMismatch(state).faceUp).toEqual([]);
    expect(hideMismatch(start)).toBe(start);
  });

  it("NH-11: flipping a third card hides a mismatch first, so no timer is needed", () => {
    const start = createMemoryGame(rng);
    const { first, pair, other } = layout(start);
    const state = flipCard(flipCard(flipCard(start, first), other), pair);

    expect(state.faceUp).toEqual([pair]);
    expect(state.moves).toBe(1);
  });

  it("NH-11: ignores matched, face-up and unknown cards", () => {
    const start = createMemoryGame(rng);
    const { first } = layout(start);
    const flipped = flipCard(start, first);

    expect(flipCard(flipped, first)).toBe(flipped);
    expect(flipCard(start, 99)).toBe(start);
  });

  it("NH-11: is complete when every pair is found", () => {
    let state = createMemoryGame(rng, 2);
    expect(isMemoryComplete(state)).toBe(false);
    for (const mascot of new Set(state.cards.map((card) => card.mascot))) {
      const [a, b] = state.cards
        .map((card, i) => (card.mascot === mascot ? i : -1))
        .filter((i) => i >= 0);
      state = flipCard(flipCard(state, a ?? 0), b ?? 0);
    }
    expect(isMemoryComplete(state)).toBe(true);
  });

  it("NH-11: every level fills its grid and has enough mascots", () => {
    for (const level of MEMORY_LEVELS) {
      const { pairs, columns } = MEMORY_LAYOUTS[level];
      expect((pairs * 2) % columns).toBe(0);
      expect(createMemoryGame(rng, pairs).cards).toHaveLength(pairs * 2);
    }
  });

  it("NH-11: counts pairs found and pairs in a row; a mismatch ends the streak", () => {
    const start = createMemoryGame(rng);
    const { first, pair } = layout(start);
    const matched = flipCard(flipCard(start, first), pair);
    expect(pairsFound(start)).toBe(0);
    expect(pairsFound(matched)).toBe(1);
    expect(matched.streak).toBe(1);

    const [a = 0, ...rest] = matched.cards.flatMap((card, i) =>
      card.matched ? [] : [i],
    );
    const b =
      rest.find((i) => matched.cards[i]?.mascot !== matched.cards[a]?.mascot) ??
      0;
    expect(flipCard(flipCard(matched, a), b).streak).toBe(0);
  });
});
