import type { Pad } from "./simonGame";

/** One note of a game sound. */
export interface GameNote {
  readonly frequency: number;
  /** Seconds after the sound starts. */
  readonly at: number;
  /** Length in seconds. */
  readonly duration: number;
}

/** A short synthesised sound. */
export interface GameSound {
  readonly wave: "sine" | "triangle" | "square" | "sawtooth";
  /** Loudness from 0 to 1; kept low because games repeat their sounds a lot. */
  readonly volume: number;
  readonly notes: readonly GameNote[];
}

/** Builds a run of evenly spaced notes. */
function run(
  frequencies: readonly number[],
  spacing: number,
  duration: number,
): GameNote[] {
  return frequencies.map((frequency, index) => ({
    frequency,
    at: index * spacing,
    duration,
  }));
}

/** Every sound of the mini-games (NH-11), made of plain notes so nothing is downloaded. */
export const GAME_SOUNDS = {
  countdown: { wave: "triangle", volume: 0.12, notes: run([440], 0, 0.14) },
  go: { wave: "triangle", volume: 0.14, notes: run([880], 0, 0.3) },
  fruit: { wave: "triangle", volume: 0.12, notes: run([660, 880], 0.05, 0.09) },
  golden: {
    wave: "triangle",
    volume: 0.13,
    notes: run([784, 988, 1175, 1568], 0.06, 0.12),
  },
  power: {
    wave: "square",
    volume: 0.05,
    notes: run([523, 659, 784, 1047], 0.05, 0.1),
  },
  heart: { wave: "sine", volume: 0.14, notes: run([659, 988], 0.1, 0.2) },
  boom: {
    wave: "sawtooth",
    volume: 0.1,
    notes: run([140, 95, 60], 0.07, 0.16),
  },
  splat: { wave: "sine", volume: 0.08, notes: run([200, 150], 0.05, 0.08) },
  flip: { wave: "sine", volume: 0.07, notes: run([520], 0, 0.06) },
  match: { wave: "triangle", volume: 0.13, notes: run([659, 988], 0.09, 0.18) },
  mismatch: { wave: "sine", volume: 0.09, notes: run([330, 262], 0.1, 0.14) },
  oops: { wave: "triangle", volume: 0.13, notes: run([233, 175], 0.14, 0.24) },
  drop: { wave: "triangle", volume: 0.13, notes: run([196, 165], 0.04, 0.1) },
  "perfect-1": {
    wave: "triangle",
    volume: 0.13,
    notes: run([523, 784], 0.06, 0.14),
  },
  "perfect-2": {
    wave: "triangle",
    volume: 0.13,
    notes: run([587, 880], 0.06, 0.14),
  },
  "perfect-3": {
    wave: "triangle",
    volume: 0.13,
    notes: run([659, 988], 0.06, 0.14),
  },
  "perfect-4": {
    wave: "triangle",
    volume: 0.13,
    notes: run([784, 1175], 0.06, 0.14),
  },
  "perfect-5": {
    wave: "triangle",
    volume: 0.13,
    notes: run([1047, 1319, 1568], 0.06, 0.16),
  },
  chomp: { wave: "square", volume: 0.05, notes: run([330, 494], 0.05, 0.07) },
  level: {
    wave: "square",
    volume: 0.05,
    notes: run([392, 523, 659], 0.08, 0.12),
  },
  hop: { wave: "sine", volume: 0.07, notes: run([392, 523], 0.04, 0.07) },
  spring: {
    wave: "triangle",
    volume: 0.11,
    notes: run([330, 494, 740, 988], 0.04, 0.09),
  },
  rocket: {
    wave: "sawtooth",
    volume: 0.05,
    notes: run([165, 220, 294, 392, 523], 0.09, 0.16),
  },
  puff: { wave: "sine", volume: 0.09, notes: run([294, 196], 0.05, 0.09) },
  shoot: { wave: "sine", volume: 0.08, notes: run([523, 698], 0.03, 0.05) },
  slide: {
    wave: "sine",
    volume: 0.06,
    notes: run([880, 740, 622], 0.05, 0.08),
  },
  putt: { wave: "triangle", volume: 0.14, notes: run([698], 0, 0.07) },
  tock: { wave: "triangle", volume: 0.07, notes: run([262], 0, 0.05) },
  disc: { wave: "sine", volume: 0.14, notes: run([294, 220], 0.05, 0.09) },
  lose: {
    wave: "triangle",
    volume: 0.13,
    notes: run([392, 330, 262], 0.15, 0.24),
  },
  finish: {
    wave: "triangle",
    volume: 0.14,
    notes: run([523, 659, 784, 1047], 0.12, 0.26),
  },
  "pad-0": { wave: "triangle", volume: 0.16, notes: run([262], 0, 0.34) },
  "pad-1": { wave: "triangle", volume: 0.16, notes: run([330], 0, 0.34) },
  "pad-2": { wave: "triangle", volume: 0.16, notes: run([392], 0, 0.34) },
  "pad-3": { wave: "triangle", volume: 0.16, notes: run([523], 0, 0.34) },
} as const satisfies Readonly<Record<string, GameSound>>;

/** Name of one game sound. */
export type GameSoundId = keyof typeof GAME_SOUNDS;

const PAD_SOUNDS: Readonly<Record<Pad, GameSoundId>> = {
  0: "pad-0",
  1: "pad-1",
  2: "pad-2",
  3: "pad-3",
};

/** Perfect blocks in a row climb a scale, so a streak can be heard growing (NH-20). */
export function perfectSound(streak: number): GameSoundId {
  switch (streak) {
    case 1:
      return "perfect-1";
    case 2:
      return "perfect-2";
    case 3:
      return "perfect-3";
    case 4:
      return "perfect-4";
    default:
      return "perfect-5";
  }
}

/** The note of a Simon pad; the four notes form a chord, so every pattern sounds nice. */
export function padSound(pad: Pad): GameSoundId {
  return PAD_SOUNDS[pad];
}
