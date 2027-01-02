import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  TRIED_GAMES_KEY,
  clearTriedGames,
  loadTriedGames,
  saveTriedGame,
} from "./triedGamesStore";

beforeEach(() => {
  localStorage.clear();
});

describe("triedGamesStore", () => {
  it("NH-20: remembers each tried game once", () => {
    expect(loadTriedGames()).toEqual([]);
    expect(saveTriedGame("four")).toBe(true);
    expect(saveTriedGame("tower")).toBe(true);
    expect(saveTriedGame("four")).toBe(true);
    expect(loadTriedGames()).toEqual(["tower", "four"]);
  });

  it("FR-IO-4: can be cleared", () => {
    saveTriedGame("dragon");
    clearTriedGames();
    expect(loadTriedGames()).toEqual([]);
  });

  it("NH-20: damaged or unknown values count as nothing tried", () => {
    localStorage.setItem(TRIED_GAMES_KEY, "{not json");
    expect(loadTriedGames()).toEqual([]);
    localStorage.setItem(TRIED_GAMES_KEY, '["chess"]');
    expect(loadTriedGames()).toEqual([]);
  });

  it("NH-20: blocked or full storage is reported and harmless", () => {
    const full: Storage = {
      length: 0,
      clear: vi.fn(),
      getItem: () => null,
      key: () => null,
      removeItem: vi.fn(),
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    };
    expect(saveTriedGame("four", full)).toBe(false);
    expect(saveTriedGame("four", null)).toBe(false);
    expect(loadTriedGames(null)).toEqual([]);
    expect(() => {
      clearTriedGames(null);
    }).not.toThrow();
  });
});
