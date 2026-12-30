import { describe, expect, it } from "vitest";
import { NORMAL_CATCH } from "./catchGame";
import {
  catchStars,
  featuredScore,
  isNewGameBest,
  memoryScoreKey,
  memoryStars,
  parseGameScores,
  simonStars,
} from "./gameScore";
import { SIMON_MAX_ROUNDS } from "./simonGame";

describe("isNewGameBest", () => {
  it("NH-11: more points win in Catch and Simon", () => {
    expect(isNewGameBest("catch", 10, undefined)).toBe(true);
    expect(isNewGameBest("catch", 11, 10)).toBe(true);
    expect(isNewGameBest("simon", 10, 10)).toBe(false);
    expect(isNewGameBest("simon", 9, 10)).toBe(false);
  });

  it("NH-11: fewer moves win in Memory", () => {
    expect(isNewGameBest("memory-easy", 9, 10)).toBe(true);
    expect(isNewGameBest("memory-easy", 10, 10)).toBe(false);
    expect(isNewGameBest("memory-hard", 11, 10)).toBe(false);
  });

  it("NH-11: zero points are never a best result", () => {
    expect(isNewGameBest("catch", 0, undefined)).toBe(false);
  });
});

describe("parseGameScores", () => {
  it("NH-11: keeps valid scores and drops everything else", () => {
    expect(
      parseGameScores({
        catch: 120,
        simon: "9",
        "memory-easy": -1,
        "memory-hard": Number.NaN,
        bubble: 5,
      }),
    ).toEqual({ catch: 120 });
    expect(parseGameScores(null)).toEqual({});
    expect(parseGameScores("x")).toEqual({});
  });
});

describe("featuredScore", () => {
  it("NH-11: Memory shows its hardest finished board", () => {
    const scores = { "memory-easy": 8, "memory-medium": 14, catch: 50 };
    expect(featuredScore("memory", scores)).toEqual({
      key: "memory-medium",
      best: 14,
    });
    expect(featuredScore("catch", scores)).toEqual({ key: "catch", best: 50 });
    expect(featuredScore("simon", scores)).toBeNull();
    expect(memoryScoreKey("hard")).toBe("memory-hard");
  });
});

describe("stars", () => {
  it("NH-11: finishing always gives one star, good results two or three", () => {
    const [two, three] = NORMAL_CATCH.starScores;
    expect(catchStars(0, NORMAL_CATCH)).toBe(1);
    expect(catchStars(two, NORMAL_CATCH)).toBe(2);
    expect(catchStars(three, NORMAL_CATCH)).toBe(3);

    expect(simonStars(0)).toBe(1);
    expect(simonStars(SIMON_MAX_ROUNDS / 2)).toBe(2);
    expect(simonStars(SIMON_MAX_ROUNDS)).toBe(3);

    expect(memoryStars(12, "easy")).toBe(3);
    expect(memoryStars(18, "easy")).toBe(2);
    expect(memoryStars(19, "easy")).toBe(1);
    expect(memoryStars(20, "hard")).toBe(3);
  });
});
