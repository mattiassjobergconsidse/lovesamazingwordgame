import { useId } from "react";
import {
  DIRECTION_MODES,
  SESSION_SIZES,
  isDirectionMode,
} from "../../core/settings";
import { useSettings } from "../../hooks/useSettings";
import { useI18n } from "../../i18n";

/** How a practice session is put together and checked (FR-SETT-1). */
export function PracticeSettings() {
  const { t } = useI18n();
  const { settings, updateSettings } = useSettings();
  const id = useId();

  return (
    <section
      className="practice-settings"
      aria-labelledby="settings-practice-heading"
    >
      <h2 id="settings-practice-heading">{t("settings.practice.heading")}</h2>
      <div className="field">
        <label htmlFor={`${id}-size`} className="field-label">
          {t("settings.practice.size")}
        </label>
        <select
          id={`${id}-size`}
          className="text-input"
          value={settings.sessionSize}
          onChange={(event) => {
            const size = SESSION_SIZES.find(
              (candidate) => String(candidate) === event.target.value,
            );
            if (size !== undefined) {
              updateSettings({ sessionSize: size });
            }
          }}
        >
          {SESSION_SIZES.map((size) => (
            <option key={size} value={size}>
              {size === "all" ? t("settings.practice.size.all") : size}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${id}-direction`} className="field-label">
          {t("settings.practice.direction")}
        </label>
        <select
          id={`${id}-direction`}
          className="text-input"
          aria-describedby={`${id}-direction-hint`}
          value={settings.directionMode}
          onChange={(event) => {
            if (isDirectionMode(event.target.value)) {
              updateSettings({ directionMode: event.target.value });
            }
          }}
        >
          {DIRECTION_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {t(`settings.practice.direction.${mode}`)}
            </option>
          ))}
        </select>
        <p id={`${id}-direction-hint`}>
          {t("settings.practice.direction.hint")}
        </p>
      </div>
      <label className="check-field">
        <input
          type="checkbox"
          checked={settings.ignoreAccents}
          onChange={(event) => {
            updateSettings({ ignoreAccents: event.target.checked });
          }}
        />
        {t("settings.practice.ignoreAccents")}
      </label>
    </section>
  );
}
