import type { Stars } from "../../core/gameScore";
import { useI18n } from "../../i18n";

const STAR_PATH =
  "M24 3l6.3 13.4 14.7 1.9-10.8 10.1 2.8 14.5L24 35.8 11 42.9l2.8-14.5L3 18.3l14.7-1.9z";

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
