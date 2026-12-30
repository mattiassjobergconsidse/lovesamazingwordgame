import {
  TROPHY_DEFINITIONS,
  type TrophyId,
} from "../../core/trophyDefinitions";
import { useI18n } from "../../i18n";
import { routeToHash } from "../../router";

/** Celebrates the trophies a session unlocked, on its end screen (NH-10). */
export function NewTrophies({ ids }: { readonly ids: readonly TrophyId[] }) {
  const { t } = useI18n();
  const trophies = TROPHY_DEFINITIONS.filter(({ id }) => ids.includes(id));

  return (
    // The trophies are found just after the end screen opened, so they are announced.
    <section
      className="new-trophies"
      role="status"
      aria-labelledby="new-trophies-heading"
    >
      <h2 id="new-trophies-heading">
        {t(trophies.length === 1 ? "trophy.new.single" : "trophy.new.multiple")}
      </h2>
      <ul>
        {trophies.map(({ id, emoji }) => (
          <li key={id}>
            <span className="new-trophy-emoji" aria-hidden="true">
              {emoji}
            </span>
            {t(`trophy.${id}.name`)}
          </li>
        ))}
      </ul>
      <a href={routeToHash({ name: "trophies" })}>{t("trophy.new.all")}</a>
    </section>
  );
}
