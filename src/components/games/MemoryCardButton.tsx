import type { CSSProperties } from "react";
import type { MemoryCard } from "../../core/memoryGame";
import { useI18n } from "../../i18n";
import { MASCOT_IMAGES } from "../common/mascotImages";

interface MemoryCardButtonProps {
  readonly card: MemoryCard;
  /** Position on the board, counted from 0. */
  readonly index: number;
  readonly faceUp: boolean;
  /** Part of the pair that was just turned over and did not match. */
  readonly isMismatch: boolean;
  readonly onFlip: () => void;
}

/** One card that turns over in 3D: a patterned back and a mascot on the front (NH-11). */
export function MemoryCardButton({
  card,
  index,
  faceUp,
  isMismatch,
  onFlip,
}: MemoryCardButtonProps) {
  const { t } = useI18n();
  const n = index + 1;
  const name = t(`mascot.name.${card.mascot}`);
  const label = card.matched
    ? t("game.memory.cardMatched", { n, name })
    : faceUp
      ? t("game.memory.cardShown", { n, name })
      : t("game.memory.cardHidden", { n });
  // The position staggers the deal and the final wave.
  const style = { "--card-index": index } as CSSProperties;

  return (
    <button
      type="button"
      className="memory-card"
      data-face={card.matched ? "matched" : faceUp ? "up" : "down"}
      data-mismatch={isMismatch}
      style={style}
      aria-label={label}
      aria-disabled={card.matched}
      onClick={onFlip}
    >
      <span className="memory-card-inner" aria-hidden="true">
        <span className="memory-card-side memory-card-back">
          <svg viewBox="0 0 48 48">
            <path
              d="M24 3l6.3 13.4 14.7 1.9-10.8 10.1 2.8 14.5L24 35.8 11 42.9l2.8-14.5L3 18.3l14.7-1.9z"
              fill="var(--game-yellow)"
              stroke="var(--game-white)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <span className="memory-card-side memory-card-front">
          <img src={MASCOT_IMAGES[card.mascot]} alt="" draggable={false} />
        </span>
      </span>
    </button>
  );
}
