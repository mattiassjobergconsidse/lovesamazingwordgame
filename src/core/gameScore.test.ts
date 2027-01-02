import { describe, expect, it } from "vitest";
import { NORMAL_CATCH } from "./catchGame";
import {
  bubbleStars,
  catchStars,
  dragonStars,
  fourStars,
  golfStars,
  hopStars,
  iceStars,
  featuredScore,
  isNewGameBest,
  memoryScoreKey,
  memoryStars,
  parseGameScores,
  simonStars,
  towerStars,
} from "./gameScore";
import { DRAGON_GOAL } from "./dragonGame";
import { BUBBLE_BOARDS } from "./bubbleGame";
import { COURSE_PAR } from "./golfGame";
import { HOP_GOAL } from "./hopGame";
import { createFourGame } from "./fourGame";
import { SIMON_MAX_ROUNDS } from "./simonGame";
import { TOWER_GOAL } from "./towerGame";

describe("isNewGameBest", () => {
  it("NH-11: more points win in Catch and Simon", () => {
    expect(isNewGameBest("catch", 10, undefined)).toBe(true);
    expect(isNewGameBest("catch", 11, 10)).toBe(true);
    expect(isNewGameBest("simon", 10, 10)).toBe(false);
    expect(isNewGameBest("simon", 9, 10)).toBe(false);
  });

  it("NH-20: more points win in the newer games", () => {
    for (const key of [
      "tower",
      "dragon",
      "four",
      "hop",
      "bubble",
      "ice",
      "golf",
    ] as const) {
      expect(isNewGameBest(key, 11, 10)).toBe(true);
      expect(isNewGameBest(key, 9, 10)).toBe(false);
    }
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
        chess: 5,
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

  it("NH-20: the newer games give three stars for the goal and two from half-way", () => {
    expect(towerStars(0)).toBe(1);
    expect(towerStars(TOWER_GOAL / 2)).toBe(2);
    expect(towerStars(TOWER_GOAL)).toBe(3);
    expect(dragonStars(DRAGON_GOAL / 2 - 1)).toBe(1);
    expect(dragonStars(DRAGON_GOAL / 2)).toBe(2);
    expect(dragonStars(DRAGON_GOAL)).toBe(3);
    expect(hopStars(HOP_GOAL / 2 - 1)).toBe(1);
    expect(hopStars(HOP_GOAL / 2)).toBe(2);
    expect(hopStars(HOP_GOAL)).toBe(3);
  });

  it("NH-20: Bubble Pop gives stars for emptied boards", () => {
    expect(bubbleStars(0)).toBe(1);
    expect(bubbleStars(1)).toBe(2);
    expect(bubbleStars(BUBBLE_BOARDS)).toBe(3);
  });

  it("NH-20: Ice Slide gives stars for perfect puzzles and Mini Golf for few strokes", () => {
    expect([0, 1, 2, 3, 4, 6].map(iceStars)).toEqual([1, 1, 2, 2, 3, 3]);
    expect(golfStars(COURSE_PAR - 3)).toBe(3);
    expect(golfStars(COURSE_PAR + 1)).toBe(3);
    expect(golfStars(COURSE_PAR + 2)).toBe(2);
    expect(golfStars(COURSE_PAR + 9)).toBe(1);
  });

  it("NH-20: Four in a Row gives stars for the match, or for a won round", () => {
    const game = createFourGame("easy");
    expect(fourStars({ ...game, playerWins: 2, rivalWins: 1 })).toBe(3);
    expect(fourStars({ ...game, playerWins: 1, rivalWins: 2 })).toBe(2);
    expect(fourStars({ ...game, playerWins: 0, rivalWins: 0 })).toBe(2);
    expect(fourStars({ ...game, playerWins: 0, rivalWins: 2 })).toBe(1);
  });
});
