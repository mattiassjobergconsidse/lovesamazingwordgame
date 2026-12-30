import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  FIELD_SIZE,
  GENTLE_CATCH,
  KEY_STEP,
  NORMAL_CATCH,
  comboMultiplier,
  createCatchGame,
  isRush,
  moveBasket,
  setBasketX,
  tickCatch,
  type CatchState,
  type Steering,
} from "../../core/catchGame";
import { catchStars } from "../../core/gameScore";
import { useAnimationFrame } from "../../hooks/useAnimationFrame";
import { useDelayedFlag } from "../../hooks/useDelayedFlag";
import { useI18n } from "../../i18n";
import { CatchItemArt } from "./CatchItemArt";
import { CatchPlayer } from "./CatchPlayer";
import { CatchScene } from "./CatchScene";
import { GameResult } from "./GameResult";
import type { GameProps } from "./gameProps";

/** How long the final picture stays before the result. */
const FINALE_MS = 1400;

const KEY_STEERING: Readonly<Record<string, Steering>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};

const rng = () => Math.random();

/** The player's face follows the newest event that matters. */
function playerMood({ effects }: CatchState): "idle" | "happy" | "hurt" {
  if (effects.some(({ kind }) => kind === "boom")) {
    return "hurt";
  }
  return effects.some(({ kind }) => kind !== "splat") ? "happy" : "idle";
}

/** Catch the falling fruit: glide the basket with the arrow keys, mouse or finger (NH-11). */
export function CatchGame({ reducedMotion, play }: GameProps) {
  const { t } = useI18n();
  const config = reducedMotion ? GENTLE_CATCH : NORMAL_CATCH;
  const [state, setState] = useState(createCatchGame);
  // The loop's own copy: on a slow device several frames and pointer events can pass
  // between two renders, and each has to build on the one before it.
  const latest = useRef(state);
  // Written every frame and read only by handlers, so it needs no render.
  const steering = useRef<Steering>(0);
  const areaRef = useRef<HTMLDivElement>(null);
  const playing = state.status === "playing";
  const showResult = useDelayedFlag(!playing, FINALE_MS);

  useEffect(() => {
    areaRef.current?.focus();
  }, []);

  const update = (next: CatchState) => {
    latest.current = next;
    setState(next);
  };

  useAnimationFrame((dtMs) => {
    const next = tickCatch(latest.current, dtMs, rng, config, steering.current);
    if (next === latest.current) {
      return;
    }
    for (const effect of next.effects) {
      if (effect.ageMs === 0) {
        play(effect.kind);
      }
    }
    update(next);
  }, playing);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const direction = KEY_STEERING[event.key];
    if (direction === undefined) {
      return;
    }
    event.preventDefault();
    steering.current = direction;
    if (!event.repeat && playing) {
      update(moveBasket(latest.current, direction * KEY_STEP));
    }
  };

  const onKeyUp = (event: KeyboardEvent<HTMLDivElement>) => {
    // Releasing the old key while already pressing the other one must not stop the basket.
    if (KEY_STEERING[event.key] === steering.current) {
      steering.current = 0;
    }
  };

  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    // A mouse steers by moving; a finger has to touch the field.
    const isSteering =
      event.pointerType === "mouse" ||
      event.type === "pointerdown" ||
      event.buttons > 0;
    if (playing && isSteering && rect.width > 0) {
      const x = ((event.clientX - rect.left) / rect.width) * FIELD_SIZE;
      update(setBasketX(latest.current, x));
    }
  };

  if (showResult) {
    return (
      <GameResult
        message={t("game.catch.done", { score: state.score })}
        detail={t("game.catch.bestCombo", { combo: state.bestCombo })}
        stars={catchStars(state.score, config)}
        scoreKey="catch"
        value={state.score}
        bestLabel="game.best.points"
        reducedMotion={reducedMotion}
        play={play}
      />
    );
  }

  const msLeft = Math.max(0, config.durationMs - state.elapsedMs);
  const multiplier = comboMultiplier(state.combo);
  const rush = playing && isRush(state, config);
  const isHit = state.effects.some(({ kind }) => kind === "boom");
  return (
    <div className="game-play">
      <div className="game-hud">
        <span className="game-chip">
          {t("game.catch.score", { score: state.score })}
        </span>
        <span className="game-chip">
          {t("game.catch.lives", { lives: "❤️".repeat(state.lives) })}
        </span>
        <span className="game-chip">
          {t("game.catch.time", { seconds: Math.ceil(msLeft / 1000) })}
        </span>
      </div>
      <div
        ref={areaRef}
        className="catch-area"
        data-hit={isHit}
        data-rush={rush}
        role="application"
        tabIndex={0}
        aria-label={t("game.catch.area")}
        aria-describedby="catch-help"
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={() => {
          steering.current = 0;
        }}
        onPointerDown={onPointer}
        onPointerMove={onPointer}
      >
        <CatchScene />
        <div className="catch-badges">
          {multiplier > 1 && (
            <span key={multiplier} className="catch-badge catch-badge-combo">
              {t("game.catch.combo", { multiplier })}
            </span>
          )}
          {state.magnetMs > 0 && (
            <span className="catch-badge">{t("game.catch.magnet")}</span>
          )}
          {state.slowMs > 0 && (
            <span className="catch-badge">{t("game.catch.slow")}</span>
          )}
        </div>
        <CatchPlayer
          x={state.basketX}
          mood={playerMood(state)}
          hasMagnet={state.magnetMs > 0}
        />
        {state.items.map((item) => (
          <span
            key={item.id}
            className="catch-item"
            data-kind={item.kind}
            style={{ left: `${String(item.x)}%`, top: `${String(item.y)}%` }}
          >
            <CatchItemArt kind={item.kind} />
          </span>
        ))}
        {state.effects.map((effect) => (
          <span
            key={effect.id}
            className="catch-effect"
            data-kind={effect.kind}
            aria-hidden="true"
            style={{
              left: `${String(effect.x)}%`,
              top: `${String(effect.y)}%`,
            }}
          >
            {effect.points > 0 && `+${String(effect.points)}`}
          </span>
        ))}
        {rush && state.elapsedMs < config.durationMs - config.rushMs + 1800 && (
          <p className="catch-banner">{t("game.catch.rush")}</p>
        )}
        {!playing && (
          <p className="catch-banner">
            {state.lives > 0 ? t("game.catch.timeUp") : t("game.catch.noLives")}
          </p>
        )}
      </div>
      <p id="catch-help" className="game-hint">
        {t("game.catch.help")}
      </p>
    </div>
  );
}
