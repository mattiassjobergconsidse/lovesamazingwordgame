import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { isSameCell, type Cell, type Direction } from "../../core/dragonGame";
import { iceStars } from "../../core/gameScore";
import {
  ICE_GRID,
  ICE_PUZZLES,
  askForHint,
  continueIce,
  createIceGame,
  moveOnIce,
  restartIce,
  type IceState,
} from "../../core/iceGame";
import { useSettings } from "../../hooks/useSettings";
import { useSwipe } from "../../hooks/useSwipe";
import { useI18n, type MessageKey } from "../../i18n";
import { MASCOT_IMAGES } from "../common/mascotImages";
import { DragonPad } from "./DragonPad";
import { GameResult } from "./GameResult";
import type { GameProps } from "./gameProps";
import { ICE_CELL, atCell } from "./iceCell";
import { IceHole } from "./IceHole";
import { IceIgloo } from "./IceIgloo";
import { IceRock } from "./IceRock";
import "./ice.css";

/** Time to slide over one cell. */
const CELL_MS = 65;
/** Shortest slide, so it can be seen. */
const MIN_SLIDE_MS = 130;
/** How long the igloo, or a splash, is shown before the game goes on. */
const SOLVED_MS = 1400;
const SUNK_MS = 900;

const SIZE = ICE_GRID * ICE_CELL;
const MASCOT_SIZE = 11;

const KEY_DIRECTIONS: Readonly<Record<string, Direction>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

const ARROW_TURNS: Readonly<Record<Direction, number>> = {
  up: 0,
  right: 90,
  down: 180,
  left: 270,
};

const rng = () => Math.random();

/** Something the player has to wait for: the slide itself, or the moment after it. */
interface Wait {
  readonly kind: "slide" | "rest";
  readonly ms: number;
  /** The fish stays until the slide has reached it. */
  readonly fish: Cell | null;
}

/** What the line above the ice says. */
function statusMessage(state: IceState, isSliding: boolean): MessageKey {
  const { status, hint, isHinted, moves, puzzle } = state;
  if (!isSliding && status === "sunk") {
    return "game.ice.sunk";
  }
  if (!isSliding && status === "solved") {
    return !isHinted && moves === puzzle.best
      ? "game.ice.perfect"
      : "game.ice.solved";
  }
  if (hint === null) {
    return "game.ice.go";
  }
  return hint === "restart" ? "game.ice.stuck" : `game.ice.hint.${hint}`;
}

/** Slide across the ice to the igloo in as few moves as possible (NH-20). */
export function IceGame({ reducedMotion, play }: GameProps) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const [state, setState] = useState(() => createIceGame(rng));
  const [wait, setWait] = useState<Wait | null>(null);
  // One move can be entered ahead, so quick players do not lose key presses.
  const queued = useRef<Direction | null>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const { puzzle, position, status } = state;
  const isSliding = wait?.kind === "slide";

  useEffect(() => {
    areaRef.current?.focus();
  }, []);

  const slide = (direction: Direction) => {
    const next = moveOnIce(state, direction);
    if (next === state) {
      play("tock");
      return;
    }
    const cells =
      Math.abs(next.position.x - position.x) +
      Math.abs(next.position.y - position.y);
    play("slide");
    setState(next);
    setWait({
      kind: "slide",
      ms: Math.max(MIN_SLIDE_MS, cells * CELL_MS),
      fish: puzzle.fish,
    });
  };

  const steer = (direction: Direction) => {
    if (wait === null) {
      slide(direction);
    } else if (isSliding) {
      queued.current = direction;
    }
  };

  const endSlide = (fish: Cell | null) => {
    const next = queued.current;
    queued.current = null;
    if (fish !== null && puzzle.fish === null) {
      play("fruit");
    }
    if (status === "solved" || status === "sunk") {
      play(status === "solved" ? "golden" : "splat");
      setWait({
        kind: "rest",
        ms: status === "solved" ? SOLVED_MS : SUNK_MS,
        fish: null,
      });
      return;
    }
    setWait(null);
    if (next !== null) {
      slide(next);
    }
  };

  const endWait = useEffectEvent(({ kind, fish }: Wait) => {
    if (kind === "slide") {
      endSlide(fish);
    } else {
      setWait(null);
      setState(continueIce(state, rng));
    }
  });
  useEffect(() => {
    if (wait === null) {
      return;
    }
    const id = window.setTimeout(() => {
      endWait(wait);
    }, wait.ms);
    return () => {
      window.clearTimeout(id);
    };
  }, [wait]);

  const showHint = () => {
    if (wait === null) {
      play("flip");
      setState(askForHint(state));
    }
  };
  const restart = () => {
    if (wait === null) {
      play("flip");
      setState(restartIce(state));
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const direction = KEY_DIRECTIONS[event.key];
    if (direction !== undefined) {
      event.preventDefault();
      if (!event.repeat) {
        steer(direction);
      }
    } else if (event.key.toLowerCase() === "h") {
      showHint();
    } else if (event.key.toLowerCase() === "r") {
      restart();
    }
  };

  const swipe = useSwipe(steer);

  if (status === "won") {
    return (
      <GameResult
        message={t("game.ice.done", { puzzles: ICE_PUZZLES })}
        detail={t("game.ice.score", {
          score: state.score,
          perfect: state.perfect,
          fish: state.fish,
        })}
        stars={iceStars(state.perfect)}
        scoreKey="ice"
        value={state.score}
        bestLabel="game.best.points"
        reducedMotion={reducedMotion}
        play={play}
      />
    );
  }

  const fish = isSliding ? wait.fish : puzzle.fish;
  const isResting = wait?.kind === "rest";
  const backToField = (action: () => void) => () => {
    action();
    areaRef.current?.focus();
  };
  return (
    <div className="game-play ice-play">
      <div className="game-hud">
        <span className="game-chip">
          {t("game.ice.puzzle", { number: state.number, puzzles: ICE_PUZZLES })}
        </span>
        <span className="game-chip">
          {t("game.ice.moves", { moves: state.moves, best: puzzle.best })}
        </span>
        <span className="game-chip">
          {t("game.catch.score", { score: state.score })}
        </span>
      </div>
      <p className="simon-status" role="status">
        {t(statusMessage(state, isSliding))}
      </p>
      <div
        ref={areaRef}
        className="ice-area"
        role="application"
        tabIndex={0}
        aria-label={t("game.ice.area")}
        aria-describedby="ice-help"
        onKeyDown={onKeyDown}
        {...swipe}
      >
        <svg viewBox={`0 0 ${String(SIZE)} ${String(SIZE)}`} aria-hidden="true">
          <g key={state.number} className="ice-puzzle">
            <circle
              cx={(puzzle.start.x + 0.5) * ICE_CELL}
              cy={(puzzle.start.y + 0.5) * ICE_CELL}
              r="4"
              fill="none"
              stroke="var(--game-blue)"
              strokeWidth="0.6"
              strokeDasharray="1.5 1.2"
            />
            {puzzle.holes.map((cell) => (
              <IceHole
                key={`${String(cell.x)}-${String(cell.y)}`}
                cell={cell}
              />
            ))}
            {puzzle.rocks.map((cell) => (
              <IceRock
                key={`${String(cell.x)}-${String(cell.y)}`}
                cell={cell}
              />
            ))}
            {fish !== null && (
              <g transform={atCell(fish)}>
                <text
                  className="ice-fish"
                  x="5"
                  y="7.3"
                  fontSize="6.5"
                  textAnchor="middle"
                >
                  🐟
                </text>
              </g>
            )}
            <IceIgloo cell={puzzle.igloo} />
          </g>
          <g
            className="ice-player"
            style={{
              transform: `translate(${String(position.x * ICE_CELL)}px, ${String(position.y * ICE_CELL)}px)`,
              transitionDuration: isSliding ? `${String(wait.ms)}ms` : "0ms",
            }}
          >
            {state.hint !== null && state.hint !== "restart" && (
              <g
                transform={`translate(5 5) rotate(${String(ARROW_TURNS[state.hint])})`}
              >
                <path
                  className="ice-arrow"
                  d="M0-13l4 5H1.5v4h-3v-4H-4z"
                  fill="var(--game-yellow)"
                  stroke="var(--game-ink)"
                  strokeWidth="0.6"
                  strokeLinejoin="round"
                />
              </g>
            )}
            <image
              className="ice-mascot"
              data-state={isResting ? status : "sliding"}
              href={MASCOT_IMAGES[settings.mascot]}
              x={(ICE_CELL - MASCOT_SIZE) / 2}
              y={ICE_CELL - MASCOT_SIZE - 0.5}
              width={MASCOT_SIZE}
              height={MASCOT_SIZE}
            />
          </g>
        </svg>
      </div>
      <div className="ice-actions">
        <button
          type="button"
          className="button button-secondary"
          onClick={backToField(showHint)}
        >
          <span aria-hidden="true">💡 </span>
          {t("game.ice.hint")}
        </button>
        <button
          type="button"
          className="button button-secondary"
          aria-disabled={isSameCell(position, puzzle.start)}
          onClick={backToField(restart)}
        >
          <span aria-hidden="true">↩️ </span>
          {t("game.ice.restart")}
        </button>
      </div>
      <DragonPad onSteer={steer} />
      <p id="ice-help" className="game-hint">
        {t("game.ice.help")}
      </p>
    </div>
  );
}
