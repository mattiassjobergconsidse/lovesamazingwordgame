import { describe, expect, it } from "vitest";
import {
  BONUS_LENGTH,
  SIMON_HEARTS,
  SIMON_MAX_ROUNDS,
  finishShowing,
  patternPoints,
  patternStepMs,
  pressPad,
  roundsCompleted,
  startSimon,
  type SimonState,
} from "./simonGame";

/** rng that yields pad 2 every time. */
const rng = () => 0.5;

function replay(state: SimonState): SimonState {
  let next = finishShowing(state);
  for (const pad of state.sequence) {
    next = pressPad(next, pad, rng);
  }
  return next;
}

describe("simon game", () => {
  it("NH-11: starts by showing a one-pad pattern", () => {
    const state = startSimon(rng);
    expect(state.phase).toBe("showing");
    expect(state.sequence).toEqual([2]);
  });

  it("NH-11: ignores presses while the pattern is showing", () => {
    const state = startSimon(rng);
    expect(pressPad(state, 0, rng)).toBe(state);
  });

  it("NH-11: a correct full repeat extends the pattern and shows it again", () => {
    const next = replay(startSimon(rng));
    expect(next.phase).toBe("showing");
    expect(next.sequence).toHaveLength(2);
    expect(roundsCompleted(next)).toBe(1);
  });

  it("NH-11: tracks progress inside a longer pattern", () => {
    const second = replay(startSimon(rng));
    const input = finishShowing(second);
    const [firstPad = 0] = input.sequence;
    const partial = pressPad(input, firstPad, rng);
    expect(partial.phase).toBe("input");
    expect(partial.inputIndex).toBe(1);
  });

  it("NH-11: a mistake costs a heart and shows the same pattern again", () => {
    const input = finishShowing(replay(startSimon(rng)));
    const retry = pressPad(input, 0, rng);
    expect(retry).toMatchObject({
      phase: "showing",
      isRetry: true,
      hearts: SIMON_HEARTS - 1,
      sequence: input.sequence,
      score: input.score,
    });
    expect(replay(retry)).toMatchObject({
      isRetry: false,
      hearts: SIMON_HEARTS - 1,
    });
  });

  it("NH-11: the last heart ends the game", () => {
    let state = startSimon(rng);
    for (let mistake = 0; mistake < SIMON_HEARTS; mistake += 1) {
      state = pressPad(finishShowing(state), 0, rng);
    }
    expect(state).toMatchObject({ phase: "over", hearts: 0 });
    expect(roundsCompleted(state)).toBe(0);
    expect(pressPad(state, 2, rng)).toBe(state);
  });

  it("NH-11: longer patterns give more points, and long ones count double", () => {
    expect(patternPoints(1)).toBe(10);
    expect(patternPoints(BONUS_LENGTH - 1)).toBe((BONUS_LENGTH - 1) * 10);
    expect(patternPoints(BONUS_LENGTH)).toBe(BONUS_LENGTH * 20);
    expect(replay(replay(startSimon(rng))).score).toBe(30);
  });

  it("NH-11: the pattern gets faster up to a limit, but not with reduced motion", () => {
    expect(patternStepMs(5, false)).toBeLessThan(patternStepMs(1, false));
    expect(patternStepMs(50, false)).toBe(patternStepMs(60, false));
    expect(patternStepMs(1, true)).toBe(patternStepMs(10, true));
    expect(patternStepMs(1, true)).toBeGreaterThan(patternStepMs(1, false));
  });

  it("NH-11: finishing the last round wins", () => {
    let state = startSimon(rng);
    for (let round = 0; round < SIMON_MAX_ROUNDS; round += 1) {
      state = replay(state);
    }
    expect(state.phase).toBe("won");
    expect(roundsCompleted(state)).toBe(SIMON_MAX_ROUNDS);
  });

  it("NH-11: finishShowing only acts on the showing phase", () => {
    const over: SimonState = { ...startSimon(rng), phase: "over" };
    expect(finishShowing(over)).toBe(over);
  });
});
