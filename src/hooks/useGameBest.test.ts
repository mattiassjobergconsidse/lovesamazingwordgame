import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { loadGameScores, saveGameScore } from "../storage/gameScoresStore";
import { useGameBest } from "./useGameBest";

beforeEach(() => {
  localStorage.clear();
});

describe("useGameBest", () => {
  it("NH-11: a better result is saved and stays marked as new", () => {
    saveGameScore("catch", 50);
    const { result, rerender } = renderHook(() => useGameBest("catch", 80));
    rerender();

    expect(result.current).toEqual({ best: 80, isNewBest: true });
    expect(loadGameScores()).toEqual({ catch: 80 });
  });

  it("NH-11: a worse result keeps the old best", () => {
    saveGameScore("memory-easy", 9);
    const { result } = renderHook(() => useGameBest("memory-easy", 14));

    expect(result.current).toEqual({ best: 9, isNewBest: false });
    expect(loadGameScores()).toEqual({ "memory-easy": 9 });
  });

  it("NH-11: zero points without an earlier game give no best at all", () => {
    const { result } = renderHook(() => useGameBest("catch", 0));

    expect(result.current).toEqual({ best: null, isNewBest: false });
    expect(loadGameScores()).toEqual({});
  });
});
