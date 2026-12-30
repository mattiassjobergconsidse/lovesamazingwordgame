import type { GameSoundId } from "../../core/gameSounds";

/** Props every mini-game receives. */
export interface GameProps {
  /** Use the slower or timer-free variant (`prefers-reduced-motion`). */
  readonly reducedMotion: boolean;
  /** Plays a game sound; silent while the player has muted the games. */
  readonly play: (sound: GameSoundId) => void;
}
