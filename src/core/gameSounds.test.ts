import { describe, expect, it } from "vitest";
import { GAME_SOUNDS, padSound } from "./gameSounds";
import { PADS } from "./simonGame";

describe("game sounds", () => {
  it("NH-11: every sound is short, quiet and playable", () => {
    for (const [id, { volume, notes }] of Object.entries(GAME_SOUNDS)) {
      expect(volume, id).toBeGreaterThan(0);
      expect(volume, id).toBeLessThanOrEqual(0.2);
      expect(notes.length, id).toBeGreaterThan(0);
      for (const { frequency, at, duration } of notes) {
        expect(frequency, id).toBeGreaterThanOrEqual(50);
        expect(at + duration, id).toBeLessThan(1);
      }
    }
  });

  it("NH-11: every pad has its own note", () => {
    const notes = PADS.map(
      (pad) => GAME_SOUNDS[padSound(pad)].notes[0]?.frequency,
    );
    expect(new Set(notes).size).toBe(PADS.length);
  });
});
