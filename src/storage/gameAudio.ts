/** Synthesised mini-game sounds (WebAudio) and the mute choice, NH-11. */
import {
  GAME_SOUNDS,
  type GameSound,
  type GameSoundId,
} from "../core/gameSounds";
import { getAudioContext } from "./feedback";
import { getLocalStorage } from "./preferenceMirror";

/** localStorage key of the mini-games' own mute choice. */
export const GAME_MUTED_KEY = "lovesamazingwordgame.gameMuted";

/** Whether the player muted the games. Sound is on until they do. */
export function loadGameMuted(
  storage: Storage | null = getLocalStorage(),
): boolean {
  return storage?.getItem(GAME_MUTED_KEY) === "true";
}

/**
 * Remembers the mute choice.
 *
 * @returns `false` if storage is blocked or full; the choice then lasts until reload.
 */
export function saveGameMuted(
  muted: boolean,
  storage: Storage | null = getLocalStorage(),
): boolean {
  if (storage === null) {
    return false;
  }
  try {
    storage.setItem(GAME_MUTED_KEY, String(muted));
    return true;
  } catch {
    return false;
  }
}

/**
 * Plays a game sound. Does nothing when sound is unsupported or blocked.
 *
 * @param id Which sound.
 * @param context The audio context to use; defaults to the app's shared one.
 */
export function playGameSound(
  id: GameSoundId,
  context: AudioContext | null = getAudioContext(),
): void {
  if (context === null) {
    return;
  }
  const { wave, volume, notes }: GameSound = GAME_SOUNDS[id];
  try {
    if (context.state === "suspended") {
      void context.resume();
    }
    for (const { frequency, at, duration } of notes) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime + at;
      oscillator.type = wave;
      oscillator.frequency.value = frequency;
      // A quick fade-out avoids a click at the end of each note.
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration);
    }
  } catch {
    // Sound is a nicety; a failing audio device must never stop a game.
  }
}
