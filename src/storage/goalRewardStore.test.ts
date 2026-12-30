import { beforeEach, describe, expect, it } from "vitest";
import { loadGoalRewardDate, saveGoalRewardDate } from "./goalRewardStore";

beforeEach(() => {
  localStorage.clear();
});

describe("goalRewardStore", () => {
  it("NH-11: remembers the day of the latest reward", () => {
    expect(loadGoalRewardDate()).toBeNull();
    expect(saveGoalRewardDate("2026-12-30")).toBe(true);
    expect(loadGoalRewardDate()).toBe("2026-12-30");
  });

  it("NH-11: reports blocked and full storage, so no unlimited plays are given", () => {
    expect(loadGoalRewardDate(null)).toBeNull();
    expect(saveGoalRewardDate("2026-12-30", null)).toBe(false);
    const full = {
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    } as unknown as Storage;
    expect(saveGoalRewardDate("2026-12-30", full)).toBe(false);
  });
});
