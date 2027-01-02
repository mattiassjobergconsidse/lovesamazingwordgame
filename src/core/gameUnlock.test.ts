import { describe, expect, it } from "vitest";
import {
  GAME_GROUPS,
  GAME_IDS,
  gameAccess,
  parseTriedGames,
  MIN_WORDS_FOR_UNLOCK,
  earnsGameUnlock,
  earnsGoalReward,
  grantUnlock,
  isGameId,
  parseGameUnlock,
  type UnlockInput,
} from "./gameUnlock";

const perfectSession: UnlockInput = {
  mode: "writing",
  perfect: true,
  overrides: 0,
  total: MIN_WORDS_FOR_UNLOCK,
};

describe("earnsGameUnlock", () => {
  it("NH-11: a perfect Writing session without overrides earns a play", () => {
    expect(earnsGameUnlock(perfectSession)).toBe(true);
  });

  it("NH-11: an imperfect Writing session earns nothing", () => {
    expect(earnsGameUnlock({ ...perfectSession, perfect: false })).toBe(false);
  });

  it("NH-11: an override disqualifies an otherwise perfect session", () => {
    expect(earnsGameUnlock({ ...perfectSession, overrides: 1 })).toBe(false);
  });

  it("NH-11: Writing, Quiz, Matching and Hangman sessions count", () => {
    expect(earnsGameUnlock({ ...perfectSession, mode: "quiz" })).toBe(true);
    expect(earnsGameUnlock({ ...perfectSession, mode: "matching" })).toBe(true);
    expect(earnsGameUnlock({ ...perfectSession, mode: "hangman" })).toBe(true);
    expect(earnsGameUnlock({ ...perfectSession, mode: "scramble" })).toBe(
      false,
    );
  });

  it("NH-11: a session shorter than the minimum cannot be farmed", () => {
    expect(
      earnsGameUnlock({ ...perfectSession, total: MIN_WORDS_FOR_UNLOCK - 1 }),
    ).toBe(false);
    expect(earnsGameUnlock({ ...perfectSession, total: 1 })).toBe(false);
  });
});

describe("unlock record", () => {
  it("NH-11: a new grant replaces the old one instead of accumulating", () => {
    expect(grantUnlock(5)).toEqual({ earnedAt: 5 });
  });

  it("NH-11: parses valid values and rejects malformed ones", () => {
    expect(parseGameUnlock({ earnedAt: 12 })).toEqual({ earnedAt: 12 });
    expect(parseGameUnlock(null)).toBeNull();
    expect(parseGameUnlock("x")).toBeNull();
    expect(parseGameUnlock({ earnedAt: "12" })).toBeNull();
    expect(parseGameUnlock({ earnedAt: Number.NaN })).toBeNull();
  });

  it("NH-11: recognises game IDs", () => {
    expect(isGameId("memory")).toBe(true);
    expect(isGameId("bubble")).toBe(false);
  });
});

describe("earnsGoalReward", () => {
  const reached = {
    answeredToday: 10,
    dailyGoal: 10,
    today: "2026-12-30",
    lastRewardDate: "2026-12-29",
    hasPendingPlay: false,
  };

  it("NH-11: reaching the daily goal earns a play", () => {
    expect(earnsGoalReward(reached)).toBe(true);
    expect(earnsGoalReward({ ...reached, lastRewardDate: null })).toBe(true);
    expect(earnsGoalReward({ ...reached, answeredToday: 9 })).toBe(false);
  });

  it("NH-11: only once a day, and never on top of an unused play", () => {
    expect(earnsGoalReward({ ...reached, lastRewardDate: "2026-12-30" })).toBe(
      false,
    );
    expect(earnsGoalReward({ ...reached, hasPendingPlay: true })).toBe(false);
  });
});

describe("free tries", () => {
  const play = { earnedAt: 1 };

  it("NH-20: a new game is free once, whether or not a play is waiting", () => {
    expect(gameAccess("tower", null, [])).toBe("free");
    expect(gameAccess("tower", play, [])).toBe("free");
    expect(gameAccess("tower", null, ["dragon"])).toBe("free");
  });

  it("NH-20: after the free try a game needs an earned play", () => {
    expect(gameAccess("tower", null, ["tower"])).toBe("locked");
    expect(gameAccess("tower", play, ["tower"])).toBe("earned");
  });

  it("NH-20: the first three games have no free try", () => {
    for (const game of ["memory", "catch", "simon"] as const) {
      expect(gameAccess(game, null, [])).toBe("locked");
      expect(gameAccess(game, play, [])).toBe("earned");
    }
  });

  it("NH-20: keeps only known games from storage", () => {
    expect(parseTriedGames(["four", "chess", 3, "four"])).toEqual(["four"]);
    expect(parseTriedGames({ four: true })).toEqual([]);
    expect(parseTriedGames(null)).toEqual([]);
  });
});

describe("GAME_GROUPS", () => {
  it("NH-20: shows every game in exactly one group", () => {
    const grouped = GAME_GROUPS.flatMap(({ games }) => games);
    expect([...grouped].sort()).toEqual([...GAME_IDS].sort());
  });
});
