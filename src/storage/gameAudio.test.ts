import { beforeEach, describe, expect, it, vi } from "vitest";
import { GAME_SOUNDS } from "../core/gameSounds";
import { loadGameMuted, playGameSound, saveGameMuted } from "./gameAudio";

beforeEach(() => {
  localStorage.clear();
});

/** An audio context that records the oscillators it hands out. */
function fakeContext(state: AudioContextState = "running") {
  const oscillators: {
    type: string;
    frequency: { value: number };
    start: ReturnType<typeof vi.fn>;
  }[] = [];
  const resume = vi.fn(() => Promise.resolve());
  const context = {
    state,
    currentTime: 2,
    destination: {},
    resume,
    createOscillator: () => {
      const oscillator = {
        type: "",
        frequency: { value: 0 },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(oscillator);
      return oscillator;
    },
    createGain: () => ({
      gain: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    }),
  };
  return { context: context as unknown as AudioContext, oscillators, resume };
}

describe("playGameSound", () => {
  it("NH-11: plays every note of the sound at its time", () => {
    const { context, oscillators } = fakeContext();
    playGameSound("golden", context);

    const { notes, wave } = GAME_SOUNDS.golden;
    expect(oscillators.map(({ frequency }) => frequency.value)).toEqual(
      notes.map(({ frequency }) => frequency),
    );
    expect(oscillators[1]?.type).toBe(wave);
    expect(oscillators[1]?.start).toHaveBeenCalledWith(2 + (notes[1]?.at ?? 0));
  });

  it("NH-11: wakes a suspended context", () => {
    const { context, resume } = fakeContext("suspended");
    playGameSound("flip", context);
    expect(resume).toHaveBeenCalled();
  });

  it("NH-11: never throws when audio is missing or broken", () => {
    const broken = {
      state: "running",
      createOscillator: () => {
        throw new Error("no device");
      },
    } as unknown as AudioContext;
    expect(() => {
      playGameSound("flip", null);
      playGameSound("flip", broken);
    }).not.toThrow();
  });
});

describe("mute choice", () => {
  it("NH-11: games have sound until they are muted, and remember it", () => {
    expect(loadGameMuted()).toBe(false);
    expect(saveGameMuted(true)).toBe(true);
    expect(loadGameMuted()).toBe(true);
    saveGameMuted(false);
    expect(loadGameMuted()).toBe(false);
  });

  it("NH-11: survives blocked and full storage", () => {
    expect(loadGameMuted(null)).toBe(false);
    expect(saveGameMuted(true, null)).toBe(false);
    const full = {
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    } as unknown as Storage;
    expect(saveGameMuted(true, full)).toBe(false);
  });
});
