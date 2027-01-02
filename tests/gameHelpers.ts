import { act, fireEvent, screen } from "@testing-library/react";
import { expect, vi } from "vitest";
import { GAME_UNLOCK_KEY } from "../src/storage/gameUnlockStore";
import { makeSettings } from "./factories";
import { seedDatabase, setWithPairs } from "./seed";

export async function seedOneWord(uiLanguage: "en" | "sv" = "en") {
  const { set, pairs } = setWithPairs("Week 1", [["hus", "house"]]);
  await seedDatabase({
    sets: [set],
    pairs,
    settings: makeSettings({
      activeSetId: set.id,
      directionMode: "AtoB",
      uiLanguage,
    }),
  });
}

export function grantPlay() {
  localStorage.setItem(GAME_UNLOCK_KEY, JSON.stringify({ earnedAt: 1 }));
}

export function reduceMotion() {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

/** Lets `ms` of fake time pass and applies everything that happens meanwhile. */
export function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** How long each number of the 3-2-1-Go countdown is shown. */
export const COUNTDOWN_STEP_MS = 700;

/**
 * Presses Start and skips the countdown. From here the game runs on a fake
 * clock, moved by {@link advance}, so no test depends on how fast the machine
 * is. Tests that go on with `userEvent` or `findBy` switch back to the real
 * clock first.
 */
export async function startGame() {
  const start = await screen.findByRole("button", { name: "Start" });
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  fireEvent.click(start);
  // One step per number: each timer is set by the render before it.
  for (let step = 0; step < 4; step += 1) {
    advance(COUNTDOWN_STEP_MS);
  }
  expect(document.querySelector(".game-play")).not.toBeNull();
}

/** Longest step the game accepts, so a round needs as few frames as possible. */
export const FRAME_MS = 50;
let pending: FrameRequestCallback | null = null;
let clock = 0;

/**
 * Plays `ms` of the game frame by frame but renders only once at the end,
 * which is what makes a whole round fast on any machine.
 */
export function playFrames(ms: number) {
  act(() => {
    for (let played = 0; played < ms; played += FRAME_MS) {
      clock += FRAME_MS;
      const frame = pending;
      pending = null;
      frame?.(clock);
    }
  });
}

/** Hands the animation frames of the page over to {@link playFrames}. */
export function stubFrames() {
  pending = null;
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((frame) => {
    pending = frame;
    return 1;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {
    pending = null;
  });
}
