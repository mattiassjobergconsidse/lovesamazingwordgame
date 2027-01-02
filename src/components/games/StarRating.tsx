import type { Stars } from "../../core/gameScore";
import { STAR_PATH } from "./starPath";
import { useI18n } from "../../i18n";

/** One to three stars that pop in one after the other (NH-11). */
export function StarRating({ stars }: { readonly stars: Stars }) {
  const { t } = useI18n();
  return (
    <div
      className="game-stars"
      role="img"
      aria-label={t("game.result.stars", { stars })}
    >
      {[1, 2, 3].map((position) => (
        <svg
          key={position}
          className="game-star"
          data-earned={position <= stars}
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <path d={STAR_PATH} strokeLinejoin="round" />
        </svg>
      ))}
    </div>
  );
}
