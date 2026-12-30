import {
  MEMORY_LAYOUTS,
  MEMORY_LEVELS,
  type MemoryLevel,
} from "../../core/memoryGame";
import { useI18n } from "../../i18n";

interface LevelPickerProps {
  readonly level: MemoryLevel;
  readonly onChange: (level: MemoryLevel) => void;
}

/** Board size choice shown before a Memory game (NH-11). */
export function LevelPicker({ level, onChange }: LevelPickerProps) {
  const { t } = useI18n();
  return (
    <fieldset className="game-levels">
      <legend>{t("game.memory.level")}</legend>
      {MEMORY_LEVELS.map((option) => (
        <label key={option} className="game-level">
          <input
            type="radio"
            name="memory-level"
            value={option}
            checked={option === level}
            onChange={() => {
              onChange(option);
            }}
          />
          <span>
            <strong>{t(`game.memory.level.${option}`)}</strong>{" "}
            <small>
              {t("game.memory.level.cards", {
                cards: MEMORY_LAYOUTS[option].pairs * 2,
              })}
            </small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
