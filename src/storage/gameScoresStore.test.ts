import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  GAME_SCORES_KEY,
  clearGameScores,
  loadGameScores,
  saveGameScore,
} from "./gameScoresStore";

beforeEach(() => {
  localStorage.clear();
});

/** A storage that is readable but refuses every write. */
function fullStorage(): Storage {
  return {
    length: 0,
    clear: vi.fn(),
    getItem: () => null,
    key: () => null,
    removeItem: vi.fn(),
    setItem: () => {
      throw new DOMException("full", "QuotaExceededError");
    },
  };
}

describe("gameScoresStore", () => {
  it("NH-11: stores the best result per game and ignores worse ones", () => {
    expect(loadGameScores()).toEqual({});
    expect(saveGameScore("catch", 100)).toBe(true);
    expect(saveGameScore("catch", 90)).toBe(false);
    expect(saveGameScore("memory-easy", 12)).toBe(true);
    expect(saveGameScore("memory-easy", 9)).toBe(true);
    expect(loadGameScores()).toEqual({ catch: 100, "memory-easy": 9 });
  });

  it("FR-IO-4: can be cleared", () => {
    saveGameScore("simon", 30);
    clearGameScores();
    expect(loadGameScores()).toEqual({});
  });

  it("NH-11: treats a corrupt value as no scores", () => {
    localStorage.setItem(GAME_SCORES_KEY, "{not json");
    expect(loadGameScores()).toEqual({});
  });

  it("NH-11: survives blocked and full storage", () => {
    expect(loadGameScores(null)).toEqual({});
    expect(saveGameScore("catch", 5, null)).toBe(false);
    expect(saveGameScore("catch", 5, fullStorage())).toBe(false);
    expect(() => {
      clearGameScores(null);
    }).not.toThrow();
  });
});
