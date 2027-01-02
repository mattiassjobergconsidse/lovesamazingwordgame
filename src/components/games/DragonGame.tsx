import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { FRUITS } from "../../core/catchGame";
import {
  DRAGON_GOAL,
  DRAGON_HEARTS,
  GENTLE_DRAGON,
  NORMAL_DRAGON,
  createDragonGame,
  dragonStepMs,
  glide,
  steerDragon,
  tickDragon,
  type Direction,
  type DragonEffectKind,
  type DragonState,
} from "../../core/dragonGame";
import { dragonStars } from "../../core/gameScore";
import type { GameSoundId } from "../../core/gameSounds";
import { useAnimationFrame } from "../../hooks/useAnimationFrame";
import { useDelayedFlag } from "../../hooks/useDelayedFlag";
import { useSwipe } from "../../hooks/useSwipe";
import { useI18n } from "../../i18n";
import { MASCOT_IMAGES } from "../common/mascotImages";
import { CatchItemArt } from "./CatchItemArt";
import { DragonPad } from "./DragonPad";
import { DragonPiece } from "./DragonPiece";
import { DRAGON_MASCOT } from "./dragonMascot";
import { GameResult } from "./GameResult";
import type { GameProps } from "./gameProps";
import "./dragon.css";

const FINALE_MS = 1600;
const KEY_DIRECTIONS: Readonly<Record<string, Direction>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

const EFFECT_SOUNDS: Readonly<Record<DragonEffectKind, GameSoundId>> = {
  chomp: "chomp",
  star: "golden",
  crash: "boom",
  level: "level",
};

const rng = () => Math.random();

/** The body gets thinner towards the tip of the tail. */
function segmentScale(index: number, length: number): number {
  return 1.35 - 0.6 * (index / length);
}

/** Steer the dragon to the treats while its tail keeps growing (NH-20). */
export function DragonGame({ reducedMotion, play }: GameProps) {
  const { t } = useI18n();
  const config = reducedMotion ? GENTLE_DRAGON : NORMAL_DRAGON;
  const [state, setState] = useState(() => createDragonGame(rng));
  // The loop's own copy: several frames and key presses can pass between two renders.
  const latest = useRef(state);
  const areaRef = useRef<HTMLDivElement>(null);
  const { status, body, previousBody } = state;
  const finished = status === "over" || status === "won";
  const showResult = useDelayedFlag(finished, FINALE_MS);

  useEffect(() => {
    areaRef.current?.focus();
  }, []);

  const update = (next: DragonState) => {
    latest.current = next;
    setState(next);
  };

  useAnimationFrame((dtMs) => {
    const next = tickDragon(latest.current, dtMs, rng, config);
    for (const effect of next.effects) {
      if (effect.ageMs === 0) {
        play(EFFECT_SOUNDS[effect.kind]);
      }
    }
    update(next);
  }, !showResult);

  const steer = (direction: Direction) => {
    update(steerDragon(latest.current, direction));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const direction = KEY_DIRECTIONS[event.key];
    if (direction !== undefined) {
      event.preventDefault();
      steer(direction);
    }
  };

  const swipe = useSwipe(steer);

  if (showResult) {
    return (
      <GameResult
        message={t(status === "won" ? "game.dragon.won" : "game.dragon.over", {
          eaten: state.eaten,
        })}
        detail={t("game.catch.score", { score: state.score })}
        stars={dragonStars(state.eaten)}
        scoreKey="dragon"
        value={state.score}
        bestLabel="game.best.points"
        reducedMotion={reducedMotion}
        play={play}
      />
    );
  }

  // Reduced motion moves cell by cell instead of gliding.
  const progress =
    status === "playing" && !reducedMotion
      ? Math.min(1, state.stepMs / dragonStepMs(state.eaten, config))
      : 1;
  const parts = body
    .map((cell, index) => ({
      index,
      // A tail that has just grown has no earlier place, so it waits where it is.
      places: glide(previousBody[index] ?? cell, cell, progress),
    }))
    // The head is drawn last, on top of the tail.
    .reverse();
  // The fruits take turns, so the field keeps changing.
  const treatKind = FRUITS[state.eaten % FRUITS.length] ?? "apple";
  const isLevelUp = state.effects.some(({ kind }) => kind === "level");
  return (
    <div className="game-play dragon-play">
      <div className="game-hud">
        <span className="game-chip">
          {t("game.dragon.treats", { eaten: state.eaten, goal: DRAGON_GOAL })}
        </span>
        <span className="game-chip">
          {t("game.catch.lives", { lives: "❤️".repeat(state.hearts) })}
        </span>
        <span className="game-chip">
          {t("game.catch.score", { score: state.score })}
        </span>
      </div>
      <div
        ref={areaRef}
        className="dragon-area"
        role="application"
        tabIndex={0}
        aria-label={t("game.dragon.area")}
        aria-describedby="dragon-help"
        data-hit={state.effects.some(({ kind }) => kind === "crash")}
        onKeyDown={onKeyDown}
        {...swipe}
      >
        {state.rocks.map((rock) => (
          <DragonPiece
            key={`${String(rock.x)}-${String(rock.y)}`}
            cell={rock}
            kind="rock"
          >
            <svg viewBox="0 0 48 48">
              <path
                d="M6 40c-4-8 2-20 10-26 7-5 17-4 22 4 5 7 7 16 4 22z"
                fill="var(--game-brown)"
                stroke="var(--game-ink)"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                d="M15 24c2-5 6-7 11-7M29 30l6 4"
                fill="none"
                stroke="var(--game-basket)"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          </DragonPiece>
        ))}
        {state.treat !== null && (
          <DragonPiece key={state.eaten} cell={state.treat} kind="treat">
            <CatchItemArt kind={treatKind} />
          </DragonPiece>
        )}
        {state.star !== null && (
          <DragonPiece cell={state.star} kind="star" scale={1.25}>
            <CatchItemArt kind="golden" />
          </DragonPiece>
        )}
        {parts.map(({ index, places }) =>
          places.map((place, copy) => (
            <DragonPiece
              key={`${String(index)}-${String(copy)}`}
              cell={place}
              kind={index === 0 ? "head" : "body"}
              scale={index === 0 ? 1.9 : segmentScale(index, body.length)}
            >
              {index === 0 && (
                <img
                  src={MASCOT_IMAGES[DRAGON_MASCOT]}
                  alt=""
                  draggable={false}
                />
              )}
            </DragonPiece>
          )),
        )}
        {state.effects.map(
          ({ id, kind, cell, points }) =>
            kind !== "level" && (
              <DragonPiece key={id} cell={cell} kind="effect">
                <span
                  className="catch-effect"
                  data-kind={kind === "crash" ? "boom" : "golden"}
                >
                  {points > 0 && `+${String(points)}`}
                </span>
              </DragonPiece>
            ),
        )}
        {isLevelUp && (
          <div className="game-badges">
            <span className="game-badge game-badge-combo">
              {t("game.dragon.level")}
            </span>
          </div>
        )}
        {status !== "playing" && (
          <p className="game-banner" role="status">
            {t(
              status === "won"
                ? "game.dragon.cheer"
                : status === "over"
                  ? "game.dragon.end"
                  : state.hearts < DRAGON_HEARTS
                    ? "game.dragon.again"
                    : "game.dragon.ready",
            )}
          </p>
        )}
      </div>
      <DragonPad onSteer={steer} />
      <p id="dragon-help" className="game-hint">
        {t("game.dragon.help")}
      </p>
    </div>
  );
}
