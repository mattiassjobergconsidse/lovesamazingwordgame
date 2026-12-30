import type { CSSProperties } from "react";
import { MAX_WRONG_GUESSES } from "../../core/hangman";
import { useSettings } from "../../hooks/useSettings";
import { useI18n } from "../../i18n";
import { MASCOT_IMAGES } from "../common/mascotImages";

/** Centre of each balloon and its colour; they pop from the outside in. */
const BALLOONS = [
  { x: 30, y: 44, colour: "var(--game-red)" },
  { x: 210, y: 44, colour: "var(--game-purple)" },
  { x: 66, y: 27, colour: "var(--game-orange)" },
  { x: 174, y: 27, colour: "var(--game-blue)" },
  { x: 102, y: 20, colour: "var(--game-green)" },
  { x: 138, y: 20, colour: "var(--game-pink)" },
] as const;

/** Where the strings meet: in the paws of the mascot. */
const KNOT = { x: 120, y: 92 };

interface HangmanFigureProps {
  /** Number of wrong guesses so far, 0 to {@link MAX_WRONG_GUESSES}. */
  readonly wrong: number;
  readonly status: "playing" | "won" | "lost";
}

/**
 * The user's mascot hanging from balloons, a friendlier take on the gallows
 * (NH-9): every wrong guess pops one, and solving the word lets it float away.
 */
export function HangmanFigure({ wrong, status }: HangmanFigureProps) {
  const { t } = useI18n();
  const { settings } = useSettings();
  return (
    <svg
      className="balloon-figure"
      data-status={status}
      viewBox="0 0 240 150"
      role="img"
      aria-label={t("train.hangman.figure", {
        count: MAX_WRONG_GUESSES - wrong,
        max: MAX_WRONG_GUESSES,
      })}
    >
      <g className="balloon-flight">
        {BALLOONS.map(({ x, y, colour }, index) => {
          if (index < wrong) {
            // Only the newest pop is worth a bang; older balloons are just gone.
            return index === wrong - 1 ? (
              <g key={x} className="balloon-pop" stroke={colour}>
                <path
                  d={`M${String(x)} ${String(y - 9)}v-9M${String(x)} ${String(y + 9)}v9M${String(x - 9)} ${String(y)}h-9M${String(x + 9)} ${String(y)}h9M${String(x - 7)} ${String(y - 7)}l-6-6M${String(x + 7)} ${String(y - 7)}l6-6M${String(x - 7)} ${String(y + 7)}l-6 6M${String(x + 7)} ${String(y + 7)}l6 6`}
                />
              </g>
            ) : null;
          }
          const style: CSSProperties = {
            animationDelay: `${String(index * -350)}ms`,
          };
          return (
            <g key={x} className="balloon" style={style}>
              <path
                className="balloon-string"
                d={`M${String(x)} ${String(y + 20)}Q${String((x + KNOT.x) / 2)} ${String(y + 45)} ${String(KNOT.x)} ${String(KNOT.y)}`}
              />
              <ellipse cx={x} cy={y} rx="16" ry="19" fill={colour} />
              <path
                d={`M${String(x - 4)} ${String(y + 22)}l4-5 4 5z`}
                fill={colour}
              />
              <ellipse
                className="balloon-shine"
                cx={x - 5}
                cy={y - 7}
                rx="3.5"
                ry="6"
              />
            </g>
          );
        })}
        <image
          className="balloon-mascot"
          href={MASCOT_IMAGES[settings.mascot]}
          x="90"
          y="84"
          width="60"
          height="60"
        />
      </g>
    </svg>
  );
}
