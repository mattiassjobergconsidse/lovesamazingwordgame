import { useEffect, useEffectEvent, useRef, useState } from "react";
import { simonStars } from "../../core/gameScore";
import { padSound } from "../../core/gameSounds";
import {
  PADS,
  finishShowing,
  patternStepMs,
  pressPad,
  roundsCompleted,
  startSimon,
  type Pad,
} from "../../core/simonGame";
import { useDelayedFlag } from "../../hooks/useDelayedFlag";
import { useI18n, type MessageKey } from "../../i18n";
import { isModalOpen } from "../common/modalOpen";
import { GameResult } from "./GameResult";
import type { GameProps } from "./gameProps";

/** Shapes tell the pads apart without relying on colour. */
const PAD_SHAPES: Readonly<Record<Pad, string>> = {
  0: "●",
  1: "▲",
  2: "■",
  3: "★",
};

const PAD_LABELS: Readonly<Record<Pad, MessageKey>> = {
  0: "game.simon.pad.0",
  1: "game.simon.pad.1",
  2: "game.simon.pad.2",
  3: "game.simon.pad.3",
};

/** Pause before a pattern plays, so the last press and its message can sink in. */
const LEAD_IN_MS = 1000;
/** Share of each step a pad is lit; the gap separates two equal pads in a row. */
const LIT_SHARE = 0.65;
/** How long a pad lights up when it is pressed. */
const PRESS_FLASH_MS = 220;
/** How long the board stays before the result. */
const FINALE_MS = 1200;

const rng = () => Math.random();

/** Simon pattern memory: repeat the growing pattern of four pads (NH-11). */
export function SimonGame({ reducedMotion, play }: GameProps) {
  const { t } = useI18n();
  const [state, setState] = useState(() => startSimon(rng));
  const [lit, setLit] = useState<Pad | null>(null);
  // A new object per press, so pressing the same pad twice restarts its flash.
  const [pressed, setPressed] = useState<{ readonly pad: Pad } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const { phase, sequence, hearts, isRetry } = state;
  const showing = phase === "showing";
  const finished = phase === "over" || phase === "won";
  const stepMs = patternStepMs(sequence.length, reducedMotion);
  const showResult = useDelayedFlag(finished, FINALE_MS);

  useEffect(() => {
    boardRef.current?.querySelector("button")?.focus();
  }, []);

  const lightUp = useEffectEvent((pad: Pad) => {
    setLit(pad);
    play(padSound(pad));
  });

  useEffect(() => {
    if (!showing) {
      return;
    }
    const timers: number[] = [];
    sequence.forEach((pad, index) => {
      const start = LEAD_IN_MS + index * stepMs;
      timers.push(
        window.setTimeout(() => {
          lightUp(pad);
        }, start),
        window.setTimeout(
          () => {
            setLit(null);
          },
          start + stepMs * LIT_SHARE,
        ),
      );
    });
    timers.push(
      window.setTimeout(
        () => {
          setState(finishShowing);
        },
        LEAD_IN_MS + sequence.length * stepMs,
      ),
    );
    return () => {
      timers.forEach((id) => {
        window.clearTimeout(id);
      });
    };
  }, [showing, sequence, stepMs]);

  useEffect(() => {
    if (pressed === null) {
      return;
    }
    const id = window.setTimeout(() => {
      setPressed(null);
    }, PRESS_FLASH_MS);
    return () => {
      window.clearTimeout(id);
    };
  }, [pressed]);

  const press = (pad: Pad) => {
    if (phase !== "input") {
      return;
    }
    const next = pressPad(state, pad, rng);
    play(next.hearts < hearts ? "oops" : padSound(pad));
    setPressed({ pad });
    setState(next);
  };

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    // Keys 1-4 play the pads for keyboard users.
    const pad = PADS.find((candidate) => String(candidate + 1) === event.key);
    if (pad !== undefined && !event.repeat && !isModalOpen()) {
      press(pad);
    }
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      onKey(event);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  if (showResult) {
    const rounds = roundsCompleted(state);
    return (
      <GameResult
        message={t(phase === "won" ? "game.simon.won" : "game.simon.over", {
          rounds,
        })}
        detail={t("game.simon.score", { score: state.score })}
        stars={simonStars(rounds)}
        scoreKey="simon"
        value={state.score}
        bestLabel="game.best.points"
        reducedMotion={reducedMotion}
        play={play}
      />
    );
  }

  const status: MessageKey = finished
    ? phase === "won"
      ? "game.simon.cheer"
      : "game.simon.end"
    : !showing
      ? "game.simon.repeat"
      : isRetry
        ? "game.simon.retry"
        : sequence.length === 1
          ? "game.simon.watch"
          : "game.simon.next";
  return (
    <div className="game-play">
      <div className="game-hud">
        <span className="game-chip">
          {t("game.simon.round", { round: sequence.length })}
        </span>
        <span className="game-chip">
          {t("game.catch.lives", { lives: "❤️".repeat(hearts) })}
        </span>
        <span className="game-chip">
          {t("game.simon.score", { score: state.score })}
        </span>
      </div>
      <p className="simon-status" role="status">
        {t(status)}
      </p>
      <div
        ref={boardRef}
        className="simon-pads"
        data-phase={phase}
        role="group"
        aria-label={t("game.simon.pads")}
      >
        {PADS.map((pad) => (
          <button
            key={pad}
            type="button"
            className="simon-pad"
            data-pad={pad}
            data-lit={lit === pad || pressed?.pad === pad}
            aria-disabled={phase !== "input"}
            onClick={() => {
              press(pad);
            }}
          >
            <span className="simon-shape" aria-hidden="true">
              {PAD_SHAPES[pad]}
            </span>
            <span className="simon-label">
              {t(PAD_LABELS[pad], { key: pad + 1 })}
            </span>
          </button>
        ))}
        <span className="simon-hub" aria-hidden="true">
          {phase === "input" ? "👆" : "👀"}
        </span>
      </div>
      <div className="simon-dots" aria-hidden="true">
        {sequence.map((_, index) => (
          <span
            // Dots only count; they have no identity of their own.
            key={index}
            className="simon-dot"
            data-done={phase === "input" && index < state.inputIndex}
          />
        ))}
      </div>
    </div>
  );
}
