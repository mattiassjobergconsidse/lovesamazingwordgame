import { useCallback, useState } from "react";
import type { GameSoundId } from "../core/gameSounds";
import {
  loadGameMuted,
  playGameSound,
  saveGameMuted,
} from "../storage/gameAudio";
import { isSoundSupported } from "../storage/feedback";

/** Sound of the mini-games and its mute switch. */
export interface GameSoundControls {
  /** Whether the browser can play sound at all; without it there is nothing to mute. */
  readonly supported: boolean;
  readonly muted: boolean;
  /** Plays a sound unless the games are muted. */
  readonly play: (sound: GameSoundId) => void;
  readonly toggleMuted: () => void;
}

/**
 * Game sounds are on by default and have their own mute choice (NH-11),
 * independent of the answer sounds in Settings (NH-4).
 */
export function useGameSound(): GameSoundControls {
  const [muted, setMuted] = useState(() => loadGameMuted());
  const play = useCallback(
    (sound: GameSoundId) => {
      if (!muted) {
        playGameSound(sound);
      }
    },
    [muted],
  );
  const toggleMuted = useCallback(() => {
    saveGameMuted(!muted);
    setMuted(!muted);
  }, [muted]);
  return { supported: isSoundSupported(), muted, play, toggleMuted };
}
