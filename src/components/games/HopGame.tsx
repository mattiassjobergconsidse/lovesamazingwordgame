import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { hopStars } from "../../core/gameScore";
import type { GameSoundId } from "../../core/gameSounds";
import {
  GENTLE_HOP,
  HOP_FIELD,
  HOP_GOAL,
  HOP_VIEW,
  NORMAL_HOP,
  createHopGame,
  hopScore,
  tickHop,
  type HopEffectKind,
  type HopSteering,
} from "../../core/hopGame";
import { useAnimationFrame } from "../../hooks/useAnimationFrame";
import { useDelayedFlag } from "../../hooks/useDelayedFlag";
import { useSettings } from "../../hooks/useSettings";
import { useI18n } from "../../i18n";
import { MASCOT_IMAGES } from "../common/mascotImages";
import { GameResult } from "./GameResult";
import type { GameProps } from "./gameProps";
import { HopCloudArt } from "./HopCloudArt";
import { HopStar } from "./HopStar";
import "./hop.css";

const FINALE_MS = 1600;
const MASCOT_SIZE = 19;
const STANDING: HopSteering = { kind: "keys", direction: 0 };

const KEY_DIRECTIONS: Readonly<Record<string, -1 | 1>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};

const EFFECT_SOUNDS: Readonly<Record<HopEffectKind, GameSoundId>> = {
  bounce: "hop",
  spring: "spring",
  break: "puff",
  star: "fruit",
  rocket: "rocket",
  fall: "oops",
};

/** Things to fly past, by height. */
const SCENERY: readonly {
  readonly height: number;
  readonly x: number;
  readonly emoji: string;
}[] = [
  { height: 150, x: 84, emoji: "🪁" },
  { height: 350, x: 16, emoji: "🦋" },
  { height: 600, x: 82, emoji: "🐦" },
  { height: 850, x: 20, emoji: "🌈" },
  { height: 1100, x: 80, emoji: "🦉" },
  { height: 1350, x: 18, emoji: "🦇" },
  { height: 1600, x: 80, emoji: "☄️" },
  { height: 1800, x: 20, emoji: "✨" },
];

const rng = () => Math.random();

/** Height above the ground to distance from the top of the picture. */
function toSvgY(height: number): number {
  return HOP_VIEW - height;
}

/** Bounce from cloud to cloud up to the moon (NH-20). */
export function HopGame({ reducedMotion, play }: GameProps) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const config = reducedMotion ? GENTLE_HOP : NORMAL_HOP;
  const [state, setState] = useState(() => createHopGame(rng));
  // The loop's own copy: several frames can pass between two renders.
  const latest = useRef(state);
  // Written by handlers and read every frame, so it needs no render.
  const steering = useRef<HopSteering>(STANDING);
  const areaRef = useRef<HTMLDivElement>(null);
  const playing = state.status === "playing";
  const showResult = useDelayedFlag(!playing, FINALE_MS);

  useEffect(() => {
    areaRef.current?.focus();
  }, []);

  useAnimationFrame((dtMs) => {
    const next = tickHop(latest.current, dtMs, rng, config, steering.current);
    for (const effect of next.effects) {
      if (effect.ageMs === 0) {
        play(EFFECT_SOUNDS[effect.kind]);
      }
    }
    latest.current = next;
    setState(next);
  }, !showResult);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const direction = KEY_DIRECTIONS[event.key];
    if (direction !== undefined) {
      event.preventDefault();
      steering.current = { kind: "keys", direction };
    }
  };

  const onKeyUp = (event: KeyboardEvent<HTMLDivElement>) => {
    const { current } = steering;
    // Releasing the old key while already pressing the other one must not stop the player.
    if (
      current.kind === "keys" &&
      current.direction === KEY_DIRECTIONS[event.key]
    ) {
      steering.current = STANDING;
    }
  };

  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    // A mouse steers by moving; a finger has to touch the field.
    const isSteering =
      event.pointerType === "mouse" ||
      event.type === "pointerdown" ||
      event.buttons > 0;
    if (isSteering && rect.width > 0) {
      const x = ((event.clientX - rect.left) / rect.width) * HOP_FIELD;
      steering.current = { kind: "pointer", x };
    }
  };

  const stop = () => {
    steering.current = STANDING;
  };

  const height = Math.floor(state.height);
  const isWon = state.status === "won";
  if (showResult) {
    return (
      <GameResult
        message={t(isWon ? "game.hop.won" : "game.hop.over", { height })}
        detail={t("game.hop.score", {
          score: hopScore(state),
          stars: state.stars,
        })}
        stars={hopStars(state.height)}
        scoreKey="hop"
        value={hopScore(state)}
        bestLabel="game.best.points"
        reducedMotion={reducedMotion}
        play={play}
      />
    );
  }

  const lastLanding = state.effects.findLast(
    ({ kind }) => kind === "bounce" || kind === "spring" || kind === "break",
  );
  const hasFallen = state.effects.some(({ kind }) => kind === "fall");
  const isNear = (at: number) =>
    at > state.camera - 20 && at < state.camera + HOP_VIEW + 40;
  return (
    <div className="game-play">
      <div className="game-hud">
        <span className="game-chip">
          {t("game.hop.height", { height, goal: HOP_GOAL })}
        </span>
        <span className="game-chip">
          {t("game.catch.lives", { lives: "❤️".repeat(state.hearts) })}
        </span>
        <span className="game-chip">
          {t("game.catch.score", { score: hopScore(state) })}
        </span>
      </div>
      <div
        ref={areaRef}
        className="hop-area"
        role="application"
        tabIndex={0}
        aria-label={t("game.hop.area")}
        aria-describedby="hop-help"
        data-hit={hasFallen}
        style={{ "--height": state.height / HOP_GOAL } as CSSProperties}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={stop}
        onPointerDown={onPointer}
        onPointerMove={onPointer}
        onPointerUp={(event) => {
          if (event.pointerType !== "mouse") {
            stop();
          }
        }}
        onPointerCancel={stop}
      >
        <span className="hop-night" aria-hidden="true" />
        <svg
          viewBox={`0 0 ${String(HOP_FIELD)} ${String(HOP_VIEW)}`}
          aria-hidden="true"
        >
          <g transform={`translate(0 ${String(state.camera)})`}>
            {isNear(0) && (
              <rect
                x="-5"
                y={toSvgY(0)}
                width="110"
                height="40"
                fill="var(--game-grass)"
              />
            )}
            {isNear(HOP_GOAL) && (
              <text
                x="50"
                y={toSvgY(HOP_GOAL)}
                fontSize="44"
                textAnchor="middle"
              >
                🌕
              </text>
            )}
            {SCENERY.filter((thing) => isNear(thing.height)).map((thing) => (
              <text
                key={thing.height}
                x={thing.x}
                y={toSvgY(thing.height)}
                fontSize="14"
                textAnchor="middle"
                opacity="0.75"
              >
                {thing.emoji}
              </text>
            ))}
            {state.clouds
              // The ground is drawn as grass.
              .filter(({ width }) => width < HOP_FIELD)
              .map((cloud) => (
                <HopCloudArt
                  key={cloud.id}
                  kind={cloud.kind}
                  x={cloud.x}
                  y={toSvgY(cloud.y)}
                  width={cloud.width}
                />
              ))}
            {state.items.map((item) =>
              item.kind === "star" ? (
                <HopStar key={item.id} x={item.x} y={toSvgY(item.y)} />
              ) : (
                <text
                  key={item.id}
                  className="hop-rocket"
                  x={item.x}
                  y={toSvgY(item.y) + 4}
                  fontSize="13"
                  textAnchor="middle"
                >
                  🚀
                </text>
              ),
            )}
            {state.effects.map(({ id, kind, x, y, points }) => (
              <g key={id}>
                {kind === "break" && (
                  <g className="hop-puff">
                    {[-9, -3, 4, 10].map((offset) => (
                      <circle
                        key={offset}
                        cx={x + offset}
                        cy={toSvgY(y) + 3}
                        r="3.5"
                        fill="var(--game-white)"
                      />
                    ))}
                  </g>
                )}
                {points > 0 && (
                  <text
                    className="hop-points"
                    x={x}
                    y={toSvgY(y)}
                    fontSize="8"
                    textAnchor="middle"
                  >
                    +{points}
                  </text>
                )}
              </g>
            ))}
            <g
              transform={`translate(${String(state.x)} ${String(toSvgY(state.y))}) rotate(${String(state.vx / 7)})`}
            >
              {state.rocketMs > 0 && (
                <path
                  className="hop-flame"
                  d="M-4 -1L0 13L4 -1z"
                  fill="var(--game-orange)"
                  stroke="var(--game-red)"
                />
              )}
              <image
                // A new key restarts the squash with every landing.
                key={lastLanding?.id ?? 0}
                className="hop-player"
                href={MASCOT_IMAGES[settings.mascot]}
                x={-MASCOT_SIZE / 2}
                y={1 - MASCOT_SIZE}
                width={MASCOT_SIZE}
                height={MASCOT_SIZE}
              />
            </g>
          </g>
        </svg>
        {state.rocketMs > 0 && (
          <div className="game-badges">
            <span className="game-badge game-badge-combo">
              {t("game.hop.rocket")}
            </span>
          </div>
        )}
        {playing && hasFallen && (
          <p className="game-banner">{t("game.hop.fall")}</p>
        )}
        {!playing && (
          <p className="game-banner">
            {t(isWon ? "game.hop.cheer" : "game.hop.end")}
          </p>
        )}
      </div>
      <p id="hop-help" className="game-hint">
        {t("game.hop.help")}
      </p>
    </div>
  );
}
