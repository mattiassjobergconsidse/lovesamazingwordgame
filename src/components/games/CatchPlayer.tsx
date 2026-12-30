import { useSettings } from "../../hooks/useSettings";
import { BASKET_WIDTH, BASKET_Y } from "../../core/catchGame";
import { MASCOT_IMAGES } from "../common/mascotImages";

interface CatchPlayerProps {
  /** Horizontal centre in field units. */
  readonly x: number;
  readonly mood: "idle" | "happy" | "hurt";
  readonly hasMagnet: boolean;
}

/**
 * The user's mascot carrying the basket (NH-11). The basket is drawn exactly as
 * wide as the area that catches, so what looks like a catch is one.
 */
export function CatchPlayer({ x, mood, hasMagnet }: CatchPlayerProps) {
  const { settings } = useSettings();
  return (
    <div
      className="catch-player"
      data-mood={mood}
      data-magnet={hasMagnet}
      aria-hidden="true"
      style={{
        left: `${String(x)}%`,
        top: `${String(BASKET_Y)}%`,
        width: `${String(BASKET_WIDTH)}%`,
      }}
    >
      <img src={MASCOT_IMAGES[settings.mascot]} alt="" draggable={false} />
      <svg className="catch-basket" viewBox="0 0 120 60">
        <path
          d="M6 14h108l-14 40a6 6 0 0 1-6 4H26a6 6 0 0 1-6-4z"
          fill="var(--game-basket)"
          stroke="var(--game-ink)"
          strokeWidth="3"
        />
        <path
          d="M14 28h92M18 42h84M38 16l5 40M60 16v40M82 16l-5 40"
          fill="none"
          stroke="var(--game-brown)"
          strokeWidth="3"
        />
        <rect
          x="1.5"
          y="4"
          width="117"
          height="13"
          rx="6.5"
          fill="var(--game-basket)"
          stroke="var(--game-ink)"
          strokeWidth="3"
        />
      </svg>
    </div>
  );
}
