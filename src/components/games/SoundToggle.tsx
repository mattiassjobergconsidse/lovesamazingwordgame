import type { GameSoundControls } from "../../hooks/useGameSound";
import { useI18n } from "../../i18n";

type SoundToggleProps = Pick<
  GameSoundControls,
  "supported" | "muted" | "toggleMuted"
>;

/** Mute button of the mini-games; hidden when the browser has no sound (NH-11). */
export function SoundToggle({
  supported,
  muted,
  toggleMuted,
}: SoundToggleProps) {
  const { t } = useI18n();
  if (!supported) {
    return null;
  }
  return (
    <button
      type="button"
      className="icon-button game-sound-toggle"
      aria-label={t("game.sound")}
      aria-pressed={!muted}
      onClick={toggleMuted}
    >
      <span aria-hidden="true">{muted ? "🔇" : "🔊"}</span>
    </button>
  );
}
