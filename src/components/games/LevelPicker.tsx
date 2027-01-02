import { GAME_LEVELS, type GameLevel } from "../../core/gameLevel";
import { useI18n } from "../../i18n";

interface LevelPickerProps {
  readonly level: GameLevel;
  readonly onChange: (level: GameLevel) => void;
  /** What a level means in this game, e.g. the number of cards. */
  readonly describe: (level: GameLevel) => string;
}

/** Difficulty choice shown before games that have levels (NH-11, NH-20). */
export function LevelPicker({ level, onChange, describe }: LevelPickerProps) {
  const { t } = useI18n();
  return (
    <fieldset className="game-levels">
      <legend>{t("game.memory.level")}</legend>
      {GAME_LEVELS.map((option) => (
        <label key={option} className="game-level">
          <input
            type="radio"
            name="game-level"
            value={option}
            checked={option === level}
            onChange={() => {
              onChange(option);
            }}
          />
          <span>
            <strong>{t(`game.memory.level.${option}`)}</strong>{" "}
            <small>{describe(option)}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
