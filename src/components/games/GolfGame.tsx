import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { golfStars } from "../../core/gameScore";
import type { GameSoundId } from "../../core/gameSounds";
import {
  GOLF_HEIGHT,
  GOLF_HOLES,
  GOLF_WIDTH,
  type GolfPoint,
} from "../../core/golfCourse";
import {
  BALL_RADIUS,
  COURSE_PAR,
  GENTLE_GOLF,
  MAX_STROKES,
  NORMAL_GOLF,
  createGolfGame,
  hitBall,
  holeOf,
  tickGolf,
  totalStrokes,
  type GolfEffectKind,
  type GolfState,
} from "../../core/golfGame";
import { useAnimationFrame } from "../../hooks/useAnimationFrame";
import { useSettings } from "../../hooks/useSettings";
import { useI18n, type MessageKey } from "../../i18n";
import { MASCOT_IMAGES } from "../common/mascotImages";
import { GameResult } from "./GameResult";
import type { GameProps } from "./gameProps";
import { GolfCourseArt } from "./GolfCourseArt";
import "./golf.css";

/** Pulling back this far gives full power. */
const FULL_PULL = 45;
/** A shorter pull than this does not hit, so a tap is harmless. */
const LEAST_PULL = 4;
/** What one key press changes. */
const ANGLE_STEP = 0.06;
const POWER_STEP = 0.05;
/** Dots of the aiming line at full power. */
const AIM_DOTS = 9;
const AIM_SPACING = 6;

const EFFECT_SOUNDS: Readonly<Record<GolfEffectKind, GameSoundId>> = {
  hit: "putt",
  wall: "tock",
  bumper: "spring",
  splash: "splat",
  cup: "golden",
  moveOn: "oops",
};

/** Direction and strength of the next stroke. */
interface Aim {
  /** In radians; 0 is straight up, positive to the right. */
  readonly angle: number;
  /** From 0 to 1. */
  readonly power: number;
}

/** Where on the hole a pointer is, in units. */
function toField(event: PointerEvent<HTMLDivElement>): GolfPoint {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * GOLF_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * GOLF_HEIGHT,
  };
}

/** The stroke a pull gives: away from the finger, like a slingshot. */
function aimFromPull(start: GolfPoint, now: GolfPoint): Aim | null {
  const x = start.x - now.x;
  const y = start.y - now.y;
  const length = Math.hypot(x, y);
  return length < LEAST_PULL
    ? null
    : { angle: Math.atan2(x, -y), power: Math.min(1, length / FULL_PULL) };
}

/** What is shown across the hole when something special happens. */
function bannerMessage(state: GolfState): MessageKey | null {
  if (state.status !== "pausing") {
    return null;
  }
  const kinds = state.effects.map(({ kind }) => kind);
  if (kinds.includes("splash")) {
    return "game.golf.splash";
  }
  const isFinished = state.card.length >= state.number;
  if (!isFinished) {
    return null;
  }
  if (kinds.includes("moveOn")) {
    return "game.golf.moveOn";
  }
  if (state.strokes === 1) {
    return "game.golf.ace";
  }
  return state.strokes <= holeOf(state).par
    ? "game.golf.great"
    : "game.golf.in";
}

/** Five holes of mini golf: pull back, aim and let go (NH-20). */
export function GolfGame({ reducedMotion, play }: GameProps) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const config = reducedMotion ? GENTLE_GOLF : NORMAL_GOLF;
  const [state, setState] = useState(createGolfGame);
  const [aim, setAim] = useState<Aim>({ angle: 0, power: 0.5 });
  // The loop's own copy: frames and pointer events can pass between two renders.
  const latest = useRef(state);
  const pullStart = useRef<GolfPoint | null>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const { status, ball } = state;

  useEffect(() => {
    areaRef.current?.focus();
  }, []);

  const update = (next: GolfState) => {
    for (const effect of next.effects) {
      if (effect.ageMs === 0) {
        play(EFFECT_SOUNDS[effect.kind]);
      }
    }
    latest.current = next;
    setState(next);
  };

  useAnimationFrame((dtMs) => {
    update(tickGolf(latest.current, dtMs, config));
  }, status !== "over");

  const hit = ({ angle, power }: Aim) => {
    const next = hitBall(latest.current, angle, power);
    if (next !== latest.current) {
      update(next);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const turn = (by: number) => {
      setAim({ ...aim, angle: aim.angle + by });
    };
    const press = (by: number) => {
      setAim({ ...aim, power: Math.min(1, Math.max(0.05, aim.power + by)) });
    };
    switch (event.key) {
      case "ArrowLeft":
        turn(-ANGLE_STEP);
        break;
      case "ArrowRight":
        turn(ANGLE_STEP);
        break;
      case "ArrowUp":
        press(POWER_STEP);
        break;
      case "ArrowDown":
        press(-POWER_STEP);
        break;
      case " ":
      case "Enter":
        if (!event.repeat) {
          hit(aim);
        }
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // The tee is near the edge, so a pull often ends outside the field.
    event.currentTarget.setPointerCapture(event.pointerId);
    pullStart.current = toField(event);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (pullStart.current !== null) {
      setAim(aimFromPull(pullStart.current, toField(event)) ?? aim);
    }
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = pullStart.current;
    pullStart.current = null;
    const pulled = start === null ? null : aimFromPull(start, toField(event));
    if (pulled !== null) {
      hit(pulled);
    }
  };

  if (status === "over") {
    const strokes = totalStrokes(state);
    return (
      <GameResult
        message={t("game.golf.done", { strokes })}
        detail={t("game.golf.score", { score: state.score, par: COURSE_PAR })}
        stars={golfStars(strokes)}
        scoreKey="golf"
        value={state.score}
        bestLabel="game.best.points"
        reducedMotion={reducedMotion}
        play={play}
      />
    );
  }

  const hole = holeOf(state);
  const banner = bannerMessage(state);
  const isSplash = banner === "game.golf.splash";
  const isIn = status === "pausing" && ball === hole.cup;
  const mascotX =
    hole.tee.x > GOLF_WIDTH / 2 ? hole.tee.x - 30 : hole.tee.x + 12;
  return (
    <div className="game-play">
      <div className="game-hud">
        <span className="game-chip">
          {t("game.golf.hole", {
            number: state.number,
            holes: GOLF_HOLES.length,
            par: hole.par,
          })}
        </span>
        <span className="game-chip">
          {t("game.golf.strokes", { strokes: state.strokes, max: MAX_STROKES })}
        </span>
        <span className="game-chip">
          {t("game.catch.score", { score: state.score })}
        </span>
      </div>
      <div
        ref={areaRef}
        className="golf-area"
        role="application"
        tabIndex={0}
        aria-label={t("game.golf.area")}
        aria-describedby="golf-aim golf-help"
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          pullStart.current = null;
        }}
      >
        <svg
          viewBox={`0 0 ${String(GOLF_WIDTH)} ${String(GOLF_HEIGHT)}`}
          aria-hidden="true"
        >
          <image
            href={MASCOT_IMAGES[settings.mascot]}
            x={mascotX}
            y={hole.tee.y - 8}
            width="18"
            height="18"
          />
          <GolfCourseArt hole={hole} machineMs={state.machineMs} />
          {status === "aiming" &&
            Array.from(
              { length: Math.max(1, Math.round(aim.power * AIM_DOTS)) },
              (_, index) => {
                const far = BALL_RADIUS + (index + 1) * AIM_SPACING - 2;
                return (
                  <circle
                    key={index}
                    cx={ball.x + Math.sin(aim.angle) * far}
                    cy={ball.y - Math.cos(aim.angle) * far}
                    r="1.3"
                    // From calm to hard: white, yellow, red.
                    fill={
                      index < 3
                        ? "var(--game-white)"
                        : index < 6
                          ? "var(--game-yellow)"
                          : "var(--game-red)"
                    }
                    stroke="var(--game-ink)"
                    strokeWidth="0.4"
                  />
                );
              },
            )}
          {!isSplash && (
            <circle
              className={isIn ? "golf-ball golf-ball-in" : "golf-ball"}
              cx={ball.x}
              cy={ball.y}
              r={BALL_RADIUS}
              fill="var(--game-white)"
              stroke="var(--game-ink)"
              strokeWidth="0.6"
            />
          )}
          {state.effects.map(({ id, kind, x, y, points }) => (
            <g key={id}>
              {(kind === "bumper" || kind === "splash") && (
                <circle
                  className="golf-ring"
                  cx={x}
                  cy={y}
                  r="5"
                  fill="none"
                  stroke="var(--game-white)"
                  strokeWidth="1.2"
                />
              )}
              {points > 0 && (
                <text
                  className="golf-points"
                  x={Math.min(GOLF_WIDTH - 14, Math.max(14, x))}
                  y={y + 14}
                  fontSize="9"
                  textAnchor="middle"
                >
                  +{points}
                </text>
              )}
            </g>
          ))}
        </svg>
        {banner !== null && (
          <p className="game-banner" role="status">
            {t(banner)}
          </p>
        )}
      </div>
      <p id="golf-aim" className="visually-hidden">
        {t("game.golf.aim", {
          power: Math.round(aim.power * 100),
          degrees: Math.round((aim.angle * 180) / Math.PI),
        })}
      </p>
      <p id="golf-help" className="game-hint">
        {t("game.golf.help")}
      </p>
    </div>
  );
}
