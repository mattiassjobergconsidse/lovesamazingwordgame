import type { ReactNode } from "react";
import { formatDuration } from "../../core/activity";
import {
  mistakePairs,
  sessionScore,
  sessionStars,
  type SessionState,
} from "../../core/session";
import { useI18n } from "../../i18n";
import type { MascotSpeech } from "../../hooks/useMascotSpeech";
import { routeToHash } from "../../router";
import "../common/common.css";
import type { TrophyId } from "../../core/trophyDefinitions";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { Mascot } from "../common/Mascot";
import { Confetti } from "../games/Confetti";
import "../games/games.css";
import { StarRating } from "../games/StarRating";
import { NewTrophies } from "./NewTrophies";

interface SessionResultProps {
  readonly session: SessionState;
  readonly durationMs: number;
  readonly onPractiseMistakes: () => void;
  readonly onPractiseAgain: () => void;
  /** What the mascot says about the session (NH-12). */
  readonly speech?: MascotSpeech;
  /** Replaces the "x of y correct" line when a mode scores differently (Speed Round, NH-16). */
  readonly scoreSummary?: ReactNode;
  /** Shown right under the score, e.g. the defeated boss (NH-15). */
  readonly banner?: ReactNode;
  /** Trophies this session unlocked (NH-10). */
  readonly newTrophies?: readonly TrophyId[];
  /** Extra content shown above the actions, e.g. the mini-game offer (NH-11). */
  readonly children?: ReactNode;
}

/** End screen of a session: score, time, words to review and next steps (FR-TRN-5). */
export function SessionResult({
  session,
  durationMs,
  onPractiseMistakes,
  onPractiseAgain,
  speech,
  scoreSummary,
  banner,
  newTrophies = [],
  children,
}: SessionResultProps) {
  const { t } = useI18n();
  const score = sessionScore(session);
  const mistakes = mistakePairs(session);
  const stars = sessionStars(session);
  const perfect = stars === 3;
  const reducedMotion = useReducedMotion();
  const celebrate = perfect || newTrophies.length > 0;

  return (
    <div className="session-result card">
      {celebrate && !reducedMotion && <Confetti />}
      {/* Rounds with points of their own, such as Speed Round, are not rated in stars. */}
      {scoreSummary === undefined && <StarRating stars={stars} />}
      <h1 tabIndex={-1}>{t("train.result.title")}</h1>
      {scoreSummary ?? (
        <p className="session-result-score">
          {t("train.result.score", {
            correct: score.correct,
            total: session.total,
          })}
        </p>
      )}
      <p className="session-result-time">
        {t("train.result.time", { time: formatDuration(durationMs) })}
      </p>
      {banner}
      <Mascot speech={speech} mood={perfect ? "cheer" : undefined} />
      {newTrophies.length > 0 && <NewTrophies ids={newTrophies} />}
      {perfect && scoreSummary === undefined && (
        <p>{t("train.result.perfect")}</p>
      )}
      {children}
      {mistakes.length > 0 && (
        <section aria-labelledby="session-review-heading">
          <h2 id="session-review-heading">{t("train.result.review")}</h2>
          <ul className="session-review-list">
            {mistakes.map((pair) => (
              <li key={pair.id}>
                {t("train.result.pair", { a: pair.a, b: pair.b })}
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="session-actions">
        {mistakes.length > 0 && (
          <button type="button" className="button" onClick={onPractiseMistakes}>
            {t("train.result.practiseMistakes")}
          </button>
        )}
        <button
          type="button"
          className={mistakes.length > 0 ? "button button-secondary" : "button"}
          onClick={onPractiseAgain}
        >
          {t("train.result.again")}
        </button>
        <a
          className="button button-secondary button-link"
          href={routeToHash({ name: "home" })}
        >
          {t("train.result.home")}
        </a>
      </div>
    </div>
  );
}
