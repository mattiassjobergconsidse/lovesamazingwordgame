import type { Direction } from "../../core/dragonGame";
import { useI18n } from "../../i18n";

const ARROWS: readonly (readonly [Direction, string])[] = [
  ["up", "▲"],
  ["left", "◀"],
  ["right", "▶"],
  ["down", "▼"],
];

interface DragonPadProps {
  readonly onSteer: (direction: Direction) => void;
}

/** Four arrow buttons for touch screens, next to swiping; Ice Slide uses them too (NH-20). */
export function DragonPad({ onSteer }: DragonPadProps) {
  const { t } = useI18n();
  return (
    <div
      className="dragon-pad"
      role="group"
      aria-label={t("game.dragon.steer")}
    >
      {ARROWS.map(([direction, arrow]) => (
        <button
          key={direction}
          type="button"
          className="dragon-pad-button"
          data-direction={direction}
          aria-label={t(`game.dragon.${direction}`)}
          // The finger going down has to steer at once; a click comes too late.
          onPointerDown={() => {
            onSteer(direction);
          }}
          onClick={(event) => {
            if (event.detail === 0) {
              onSteer(direction);
            }
          }}
        >
          <span aria-hidden="true">{arrow}</span>
        </button>
      ))}
    </div>
  );
}
