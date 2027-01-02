import { useEffect, useRef, useState, type CSSProperties } from "react";
import { towerStars } from "../../core/gameScore";
import { perfectSound } from "../../core/gameSounds";
import {
  FLOOR_HEIGHT,
  GENTLE_TOWER,
  NORMAL_TOWER,
  TOWER_FIELD,
  TOWER_GOAL,
  createTowerGame,
  dropBlock,
  floorsBuilt,
  tickTower,
  type TowerState,
} from "../../core/towerGame";
import { useAnimationFrame } from "../../hooks/useAnimationFrame";
import { useDelayedFlag } from "../../hooks/useDelayedFlag";
import { useSettings } from "../../hooks/useSettings";
import { useI18n } from "../../i18n";
import { MASCOT_IMAGES } from "../common/mascotImages";
import { GameResult } from "./GameResult";
import type { GameProps } from "./gameProps";
import { TowerFloor } from "./TowerFloor";
import "./tower.css";

const FINALE_MS = 1600;
/** Height of the picture in field units. */
const VIEW_HEIGHT = 120;
/** Top edge of the ground floor while the camera is at the bottom. */
const GROUND_Y = 98;
/** Gap between the tower and the swinging block. */
const HOVER = 5;
/** The camera keeps the swinging block about here. */
const CAMERA_Y = 42;
/** Floors below this many from the top are out of the picture. */
const VISIBLE_FLOORS = 10;
const MASCOT_SIZE = 17;

/** Things the tower grows past, by the floor they are next to. */
const SCENERY: readonly {
  readonly floor: number;
  readonly x: number;
  readonly emoji: string;
}[] = [
  { floor: -0.6, x: 12, emoji: "🌳" },
  { floor: 4, x: 88, emoji: "🐦" },
  { floor: 9, x: 13, emoji: "☁️" },
  { floor: 12, x: 87, emoji: "🎈" },
  { floor: 15, x: 12, emoji: "✈️" },
  { floor: 18, x: 88, emoji: "☁️" },
  { floor: 21, x: 13, emoji: "🛰️" },
  { floor: 25, x: 87, emoji: "🛸" },
  { floor: 29, x: 13, emoji: "🪐" },
  { floor: 33, x: 84, emoji: "🌙" },
];

/** Top edge of a floor in the picture before the camera moves. */
function floorY(floor: number): number {
  return GROUND_Y - floor * FLOOR_HEIGHT;
}

/** Drop the swinging block at the right moment and build a tower into space (NH-20). */
export function TowerGame({ reducedMotion, play }: GameProps) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const config = reducedMotion ? GENTLE_TOWER : NORMAL_TOWER;
  const [state, setState] = useState(createTowerGame);
  // The loop's own copy: several frames and a tap can pass between two renders.
  const latest = useRef(state);
  const fieldRef = useRef<HTMLButtonElement>(null);
  const playing = state.status === "playing";
  const showResult = useDelayedFlag(!playing, FINALE_MS);

  useEffect(() => {
    fieldRef.current?.focus();
  }, []);

  const update = (next: TowerState) => {
    latest.current = next;
    setState(next);
  };

  // Keeps running after the end, so the last piece can fall.
  useAnimationFrame((dtMs) => {
    update(tickTower(latest.current, dtMs, config));
  }, !showResult);

  const drop = () => {
    const next = dropBlock(latest.current);
    if (next === latest.current) {
      return;
    }
    play(
      next.hearts < latest.current.hearts
        ? "oops"
        : next.streak > 0
          ? perfectSound(next.streak)
          : "drop",
    );
    update(next);
  };

  const floors = floorsBuilt(state);
  if (showResult) {
    return (
      <GameResult
        message={t(
          state.status === "won" ? "game.tower.won" : "game.tower.over",
          { floors },
        )}
        detail={t("game.tower.score", {
          score: state.score,
          streak: state.bestStreak,
        })}
        stars={towerStars(floors)}
        scoreKey="tower"
        value={state.score}
        bestLabel="game.best.points"
        reducedMotion={reducedMotion}
        play={play}
      />
    );
  }

  const swingY = floorY(state.blocks.length) - HOVER;
  const camera = Math.max(0, CAMERA_Y - swingY);
  const firstVisible = Math.max(0, state.blocks.length - VISIBLE_FLOORS);
  const newest = state.effects.at(-1);
  return (
    <div className="game-play">
      <div className="game-hud">
        <span className="game-chip">
          {t("game.tower.floors", { floors, goal: TOWER_GOAL })}
        </span>
        <span className="game-chip">
          {t("game.catch.lives", { lives: "❤️".repeat(state.hearts) })}
        </span>
        <span className="game-chip">
          {t("game.catch.score", { score: state.score })}
        </span>
      </div>
      <button
        ref={fieldRef}
        type="button"
        className="tower-area"
        aria-label={t("game.tower.area")}
        aria-describedby="tower-help"
        style={
          { "--height": Math.min(1, floors / TOWER_GOAL) } as CSSProperties
        }
        onPointerDown={drop}
        onKeyDown={(event) => {
          if (event.repeat) {
            // Holding the key must not throw away one block after the other.
            event.preventDefault();
          }
        }}
        onClick={(event) => {
          // A tap has already dropped the block on the way down; keys and
          // screen readers send a click without one.
          if (event.detail === 0) {
            drop();
          }
        }}
      >
        <span className="tower-stars" aria-hidden="true" />
        <svg
          viewBox={`0 0 ${String(TOWER_FIELD)} ${String(VIEW_HEIGHT)}`}
          aria-hidden="true"
        >
          <g
            className="tower-camera"
            style={{ transform: `translateY(${String(camera)}px)` }}
          >
            <path
              d="M-5 104c20-12 40-10 55-2 18-9 36-9 55 0v30H-5z"
              fill="var(--game-hill)"
            />
            <rect
              x="-5"
              y={floorY(0) + FLOOR_HEIGHT}
              width="110"
              height="20"
              fill="var(--game-grass)"
            />
            {SCENERY.map(({ floor, x, emoji }) => (
              <text
                key={floor}
                x={x}
                y={floorY(floor)}
                fontSize="13"
                textAnchor="middle"
              >
                {emoji}
              </text>
            ))}
            <g className="tower-blocks" data-wobble={newest?.kind === "drop"}>
              {state.blocks.slice(firstVisible).map((block, index) => (
                <g key={firstVisible + index} className="tower-floor">
                  <TowerFloor
                    block={block}
                    floor={firstVisible + index}
                    y={floorY(firstVisible + index)}
                  />
                </g>
              ))}
            </g>
            {state.effects.map(({ id, kind, floor, scrap }) => {
              const landed = state.blocks[floor];
              return (
                <g key={id}>
                  {scrap !== null && (
                    <g className="tower-scrap">
                      <TowerFloor
                        block={scrap}
                        floor={floor}
                        y={floorY(floor)}
                      />
                    </g>
                  )}
                  {kind === "perfect" && landed !== undefined && (
                    <rect
                      className="tower-flash"
                      x={landed.x - landed.width / 2 - 1}
                      y={floorY(floor) - 1}
                      width={landed.width + 2}
                      height={FLOOR_HEIGHT + 2}
                      rx="2"
                      fill="none"
                      stroke="var(--game-white)"
                      strokeWidth="1.5"
                    />
                  )}
                </g>
              );
            })}
            {playing ? (
              <g
                style={{ transform: `translateX(${String(state.swing.x)}px)` }}
              >
                <image
                  href={MASCOT_IMAGES[settings.mascot]}
                  x={-MASCOT_SIZE / 2}
                  y={swingY - MASCOT_SIZE + 1}
                  width={MASCOT_SIZE}
                  height={MASCOT_SIZE}
                />
                <TowerFloor
                  block={{ x: 0, width: state.swing.width }}
                  floor={state.blocks.length}
                  y={swingY}
                />
              </g>
            ) : (
              <image
                className="tower-winner"
                href={MASCOT_IMAGES[settings.mascot]}
                x={(state.blocks.at(-1)?.x ?? 0) - MASCOT_SIZE / 2}
                y={floorY(floors) - MASCOT_SIZE + 1}
                width={MASCOT_SIZE}
                height={MASCOT_SIZE}
              />
            )}
          </g>
        </svg>
        <span className="game-badges">
          {newest?.kind === "perfect" && (
            <span key={newest.id} className="game-badge game-badge-combo">
              {state.streak > 1
                ? t("game.tower.streak", { streak: state.streak })
                : t("game.tower.perfect")}{" "}
              +{newest.points}
            </span>
          )}
        </span>
        {!playing && (
          <span className="game-banner">
            {t(state.status === "won" ? "game.tower.cheer" : "game.tower.end")}
          </span>
        )}
      </button>
      <p id="tower-help" className="game-hint">
        {t("game.tower.help")}
      </p>
    </div>
  );
}
