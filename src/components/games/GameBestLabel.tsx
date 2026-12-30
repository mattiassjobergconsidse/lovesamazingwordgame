import type { featuredScore } from "../../core/gameScore";
import { MEMORY_LEVELS } from "../../core/memoryGame";
import { useI18n } from "../../i18n";

interface GameBestLabelProps {
  readonly featured: ReturnType<typeof featuredScore>;
}

/** The best result on a game's card; nothing until the game has been played (NH-11). */
export function GameBestLabel({ featured }: GameBestLabelProps) {
  const { t } = useI18n();
  if (featured === null) {
    return null;
  }
  const { key, best } = featured;
  const level = MEMORY_LEVELS.find((candidate) => key.endsWith(candidate));
  return (
    <p className="game-card-best">
      <span aria-hidden="true">🏆 </span>
      {level === undefined
        ? t("game.best.points", { best })
        : t("game.best.level", {
            level: t(`game.memory.level.${level}`),
            best,
          })}
    </p>
  );
}
