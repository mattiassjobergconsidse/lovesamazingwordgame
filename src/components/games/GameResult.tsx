import { useEffect, useEffectEvent, useRef } from "react";
import type { ScoreKey, Stars } from "../../core/gameScore";
import { useGameUnlock } from "../../hooks/useGameUnlock";
import { useGameBest } from "../../hooks/useGameBest";
import { useI18n, type MessageKey } from "../../i18n";
import { routeToHash } from "../../router";
import { Mascot } from "../common/Mascot";
import { Confetti } from "./Confetti";
import type { GameProps } from "./gameProps";
import { StarRating } from "./StarRating";

interface GameResultProps extends GameProps {
  readonly message: string;
  /** Extra line under the message, e.g. the longest combo. */
  readonly detail?: string;
  readonly stars: Stars;
  readonly scoreKey: ScoreKey;
  /** Points, or moves for Memory; compared with the stored best. */
  readonly value: number;
  /** How the best result is worded, with a `{best}` placeholder. */
  readonly bestLabel: MessageKey;
}

/** End panel shared by all mini-games: stars, best result and the way back (NH-11). */
export function GameResult({
  message,
  detail,
  stars,
  scoreKey,
  value,
  bestLabel,
  reducedMotion,
  play,
}: GameResultProps) {
  const { t } = useI18n();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { best, isNewBest } = useGameBest(scoreKey, value);
  // A free try leaves an earned play untouched (NH-20).
  const { unlock } = useGameUnlock();
  const celebrate = useEffectEvent(() => {
    play("finish");
  });

  useEffect(() => {
    headingRef.current?.focus();
    celebrate();
  }, []);

  return (
    <div className="game-result card" role="status">
      {!reducedMotion && <Confetti />}
      <StarRating stars={stars} />
      <h2 ref={headingRef} tabIndex={-1}>
        {message}
      </h2>
      {detail !== undefined && <p>{detail}</p>}
      {isNewBest && <p className="game-new-best">{t("game.result.newBest")}</p>}
      {best !== null && <p>{t(bestLabel, { best })}</p>}
      <Mascot mood="cheer" />
      <p className="game-hint">
        {t(unlock === null ? "game.result.again" : "game.result.playLeft")}
      </p>
      <a className="button" href={routeToHash({ name: "games" })}>
        {t("game.back")}
      </a>
    </div>
  );
}
