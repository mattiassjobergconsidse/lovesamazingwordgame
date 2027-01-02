import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  BUBBLE_BOARDS,
  BUBBLE_FIELD,
  BUBBLE_HEIGHT,
  BUBBLE_RADIUS,
  DANGER_Y,
  EXTRA_SHOTS,
  GENTLE_BUBBLE,
  NORMAL_BUBBLE,
  SHOOTER,
  aimAt,
  aimPath,
  angleTo,
  boardsCleared,
  bubbleCentre,
  createBubbleGame,
  shootBubble,
  swapShots,
  tickBubble,
  type BubbleEffect,
  type BubbleState,
  type Point,
} from "../../core/bubbleGame";
import { bubbleStars } from "../../core/gameScore";
import { perfectSound, type GameSoundId } from "../../core/gameSounds";
import { useAnimationFrame } from "../../hooks/useAnimationFrame";
import { useDelayedFlag } from "../../hooks/useDelayedFlag";
import { useSettings } from "../../hooks/useSettings";
import { useI18n } from "../../i18n";
import { MASCOT_IMAGES } from "../common/mascotImages";
import { BubbleArt } from "./BubbleArt";
import { GameResult } from "./GameResult";
import type { GameProps } from "./gameProps";
import "./bubble.css";

const FINALE_MS = 1600;
/** How fast the arrow keys turn the cannon, in radians per second. */
const TURN_SPEED = 1.1;
/** A short key press turns this much, for careful aiming. */
const TURN_NUDGE = 0.03;
/** Length of the dotted line and the space between its dots. */
const AIM_LENGTH = 150;
const AIM_SPACING = 5;
const NEXT = { x: 72, y: 122 } as const;

const KEY_TURNS: Readonly<Record<string, -1 | 1>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};
const SHOOT_KEYS: readonly string[] = [" ", "Enter", "ArrowUp"];
const SWAP_KEYS: readonly string[] = ["s", "S", "ArrowDown"];

const rng = () => Math.random();

/** The sound of an effect; pops climb a scale with the streak. */
function effectSound({ kind }: BubbleEffect, streak: number): GameSoundId {
  switch (kind) {
    case "pop":
      return perfectSound(streak);
    case "drop":
      return "golden";
    case "burst":
      return "boom";
    case "clear":
      return "power";
    case "stick":
      return "flip";
  }
}

/** Where on the field a pointer is, in field units. */
function toField(event: PointerEvent<HTMLDivElement>): Point {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * BUBBLE_FIELD,
    y: ((event.clientY - rect.top) / rect.height) * BUBBLE_HEIGHT,
  };
}

/** Aim and shoot bubbles; three of a colour pop (NH-20). */
export function BubbleGame({ reducedMotion, play }: GameProps) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const config = reducedMotion ? GENTLE_BUBBLE : NORMAL_BUBBLE;
  const [state, setState] = useState(() => createBubbleGame(rng));
  // The loop's own copy: frames and pointer events can pass between two renders.
  const latest = useRef(state);
  const turning = useRef<-1 | 0 | 1>(0);
  const areaRef = useRef<HTMLDivElement>(null);
  const { status, effects, flying, current } = state;
  const playing = status === "playing";
  const showResult = useDelayedFlag(!playing, FINALE_MS);

  useEffect(() => {
    areaRef.current?.focus();
  }, []);

  const update = (next: BubbleState) => {
    latest.current = next;
    setState(next);
  };

  useAnimationFrame((dtMs) => {
    const before = latest.current;
    const turned =
      turning.current === 0
        ? before
        : aimAt(
            before,
            before.angle + (turning.current * TURN_SPEED * dtMs) / 1000,
          );
    const next = tickBubble(turned, dtMs, rng, config);
    for (const effect of next.effects) {
      if (effect.ageMs === 0) {
        play(effectSound(effect, next.streak));
      }
    }
    update(next);
  }, !showResult);

  const shoot = () => {
    const next = shootBubble(latest.current, rng);
    if (next !== latest.current) {
      play("shoot");
      update(next);
    }
  };

  const swap = () => {
    const next = swapShots(latest.current);
    if (next !== latest.current) {
      play("flip");
      update(next);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const turn = KEY_TURNS[event.key];
    const isShoot = SHOOT_KEYS.includes(event.key);
    if (turn === undefined && !isShoot && !SWAP_KEYS.includes(event.key)) {
      return;
    }
    event.preventDefault();
    if (event.repeat) {
      return;
    }
    if (turn !== undefined) {
      turning.current = turn;
      update(aimAt(latest.current, latest.current.angle + turn * TURN_NUDGE));
    } else if (isShoot) {
      shoot();
    } else {
      swap();
    }
  };

  const aim = (event: PointerEvent<HTMLDivElement>) => {
    update(aimAt(latest.current, angleTo(toField(event))));
  };

  const boards = boardsCleared(state);
  if (showResult) {
    return (
      <GameResult
        message={t(status === "won" ? "game.bubble.won" : "game.bubble.over", {
          boards,
        })}
        detail={t("game.bubble.score", {
          score: state.score,
          streak: state.bestStreak,
        })}
        stars={bubbleStars(boards)}
        scoreKey="bubble"
        value={state.score}
        bestLabel="game.best.points"
        reducedMotion={reducedMotion}
        play={play}
      />
    );
  }

  const cleared = effects.some(({ kind }) => kind === "clear");
  const dropped = effects.findLast(({ kind }) => kind === "drop");
  const popped = effects.findLast(({ kind }) => kind === "pop");
  const praise = cleared
    ? playing && t("game.bubble.clear", { extra: EXTRA_SHOTS })
    : current === "rainbow"
      ? t("game.bubble.rainbow")
      : dropped !== undefined
        ? t("game.bubble.drop", { count: dropped.bubbles.length })
        : popped !== undefined && state.streak > 1
          ? t("game.bubble.streak", { streak: state.streak })
          : false;
  return (
    <div className="game-play">
      <div className="game-hud">
        <span className="game-chip">
          {t("game.bubble.board", {
            board: state.board,
            boards: BUBBLE_BOARDS,
          })}
        </span>
        <span className="game-chip" data-low={state.shots <= 5}>
          {t("game.bubble.shots", { shots: state.shots })}
        </span>
        <span className="game-chip">
          {t("game.catch.score", { score: state.score })}
        </span>
      </div>
      <div
        ref={areaRef}
        className="bubble-area"
        role="application"
        tabIndex={0}
        aria-label={t("game.bubble.area")}
        aria-describedby="bubble-help"
        onKeyDown={onKeyDown}
        onKeyUp={(event) => {
          if (KEY_TURNS[event.key] === turning.current) {
            turning.current = 0;
          }
        }}
        onBlur={() => {
          turning.current = 0;
        }}
        onPointerDown={aim}
        onPointerMove={aim}
        onPointerUp={(event) => {
          // The cannon cannot shoot down, so a tap next to it swaps the bubbles.
          if (toField(event).y > SHOOTER.y - BUBBLE_RADIUS) {
            swap();
          } else {
            aim(event);
            shoot();
          }
        }}
      >
        <svg
          viewBox={`0 0 ${String(BUBBLE_FIELD)} ${String(BUBBLE_HEIGHT)}`}
          aria-hidden="true"
        >
          <line
            x1="0"
            x2={BUBBLE_FIELD}
            y1={DANGER_Y}
            y2={DANGER_Y}
            stroke="var(--game-pink)"
            strokeWidth="0.6"
            strokeDasharray="2 2"
          />
          {playing &&
            flying === null &&
            aimPath(state, AIM_LENGTH, AIM_SPACING)
              // The first dots are under the cannon.
              .slice(2)
              .map(({ x, y }, index) => (
                <circle
                  key={index}
                  cx={x}
                  cy={y}
                  r="0.9"
                  fill="var(--game-white)"
                  opacity="0.8"
                />
              ))}
          <g key={state.board} className="bubble-board">
            {state.bubbles.map((bubble) => (
              <BubbleArt
                key={bubble.id}
                shot={bubble.colour}
                {...bubbleCentre(bubble)}
                r={BUBBLE_RADIUS}
              />
            ))}
          </g>
          {effects.map(({ id, kind, bubbles, x, y, points }) => (
            <g key={id}>
              {bubbles.map((bubble) => (
                <g
                  key={bubble.id}
                  className={kind === "pop" ? "bubble-pop" : "bubble-fall"}
                >
                  <BubbleArt
                    shot={bubble.colour}
                    x={bubble.x}
                    y={bubble.y}
                    r={BUBBLE_RADIUS}
                  />
                </g>
              ))}
              {points > 0 && (
                <text
                  className="hop-points"
                  x={Math.max(12, Math.min(BUBBLE_FIELD - 12, x))}
                  y={kind === "drop" ? y + 12 : y}
                  fontSize="8"
                  textAnchor="middle"
                >
                  +{points}
                </text>
              )}
            </g>
          ))}
          <image
            href={MASCOT_IMAGES[settings.mascot]}
            x="16"
            y="106"
            width="23"
            height="23"
          />
          <g
            transform={`translate(${String(SHOOTER.x)} ${String(SHOOTER.y)}) rotate(${String((state.angle * 180) / Math.PI)})`}
          >
            <path
              d="M-7 6L-5-13H5L7 6z"
              fill="var(--game-orange)"
              stroke="var(--game-ink)"
              strokeWidth="1"
              strokeLinejoin="round"
            />
          </g>
          <circle
            cx={SHOOTER.x}
            cy={SHOOTER.y}
            r="8.5"
            fill="var(--game-yellow)"
            stroke="var(--game-ink)"
          />
          {state.shots > 0 && (
            <BubbleArt shot={current} {...SHOOTER} r={BUBBLE_RADIUS} />
          )}
          {state.shots > 1 && (
            <BubbleArt shot={state.next} {...NEXT} r={BUBBLE_RADIUS * 0.75} />
          )}
          {flying !== null && (
            <BubbleArt
              shot={flying.shot}
              x={flying.x}
              y={flying.y}
              r={BUBBLE_RADIUS}
            />
          )}
        </svg>
        {praise !== false && (
          <div className="bubble-praise">
            <span key={praise} className="game-badge game-badge-combo">
              {praise}
            </span>
          </div>
        )}
        {!playing && (
          <p className="game-banner">
            {t(status === "won" ? "game.bubble.cheer" : "game.bubble.end")}
          </p>
        )}
      </div>
      <button
        type="button"
        className="button button-secondary"
        onClick={() => {
          swap();
          areaRef.current?.focus();
        }}
      >
        <span aria-hidden="true">🔄 </span>
        {t("game.bubble.swap")}
      </button>
      <p id="bubble-help" className="game-hint">
        {t("game.bubble.help")}
      </p>
    </div>
  );
}
