import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { memoryScoreKey, memoryStars } from "../../core/gameScore";
import {
  MEMORY_LAYOUTS,
  createMemoryGame,
  flipCard,
  hasMismatch,
  hideMismatch,
  isMemoryComplete,
  pairsFound,
  type MemoryLevel,
} from "../../core/memoryGame";
import { useDelayedFlag } from "../../hooks/useDelayedFlag";
import { useI18n } from "../../i18n";
import { GameResult } from "./GameResult";
import type { GameProps } from "./gameProps";
import { MemoryCardButton } from "./MemoryCardButton";

/** How long a mismatch stays visible before it is turned back. */
const MISMATCH_MS = 1100;
/** How long the finished board dances before the result. */
const FINALE_MS = 1800;

const rng = () => Math.random();

/** Moves focus between cards with the arrow keys; Enter and Space flip the focused card. */
function moveFocus(event: KeyboardEvent<HTMLDivElement>, columns: number) {
  const offsets: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -columns,
    ArrowDown: columns,
  };
  const offset = offsets[event.key];
  if (offset === undefined) {
    return;
  }
  const buttons = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>("button"),
  ];
  const current = buttons.findIndex(
    (button) => button === document.activeElement,
  );
  const target = buttons[current + offset];
  if (current >= 0 && target !== undefined) {
    event.preventDefault();
    target.focus();
  }
}

interface MemoryGameProps extends GameProps {
  readonly level: MemoryLevel;
}

/** Mascot memory: find all matching pairs (NH-11). */
export function MemoryGame({ level, reducedMotion, play }: MemoryGameProps) {
  const { t } = useI18n();
  const { pairs, columns } = MEMORY_LAYOUTS[level];
  const [state, setState] = useState(() => createMemoryGame(rng, pairs));
  const mismatch = hasMismatch(state);
  const complete = isMemoryComplete(state);
  const showResult = useDelayedFlag(complete, FINALE_MS);
  const boardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    boardRef.current?.querySelector("button")?.focus();
  }, []);

  useEffect(() => {
    // With reduced motion there is no timer: the next card turns the pair back.
    if (!mismatch || reducedMotion) {
      return;
    }
    const id = window.setTimeout(() => {
      setState(hideMismatch);
    }, MISMATCH_MS);
    return () => {
      window.clearTimeout(id);
    };
  }, [mismatch, reducedMotion, state.moves]);

  const flip = (index: number) => {
    const next = flipCard(state, index);
    if (next === state) {
      return;
    }
    const isPairTurned = next.moves > state.moves;
    play(!isPairTurned ? "flip" : next.streak > 0 ? "match" : "mismatch");
    setState(next);
  };

  if (showResult) {
    return (
      <GameResult
        message={t("game.memory.done", { moves: state.moves })}
        stars={memoryStars(state.moves, level)}
        scoreKey={memoryScoreKey(level)}
        value={state.moves}
        bestLabel="game.best.moves"
        reducedMotion={reducedMotion}
        play={play}
      />
    );
  }

  const message = complete
    ? t("game.memory.complete")
    : mismatch && reducedMotion
      ? t("game.memory.hint")
      : state.streak > 1
        ? t("game.memory.streak", { streak: state.streak })
        : "";
  return (
    <div className="game-play">
      <div className="game-hud">
        <span className="game-chip">
          {t("game.memory.moves", { moves: state.moves })}
        </span>
        <span className="game-chip">
          {t("game.memory.pairs", { found: pairsFound(state), pairs })}
        </span>
      </div>
      <p className="memory-message" role="status">
        {message}
      </p>
      <div
        ref={boardRef}
        className="memory-board"
        data-level={level}
        data-complete={complete}
        role="group"
        aria-label={t("game.memory.board")}
        onKeyDown={(event) => {
          moveFocus(event, columns);
        }}
      >
        {state.cards.map((card, index) => (
          <MemoryCardButton
            // Cards never reorder, so the position is a stable key.
            key={index}
            card={card}
            index={index}
            faceUp={state.faceUp.includes(index)}
            isMismatch={mismatch && state.faceUp.includes(index)}
            onFlip={() => {
              flip(index);
            }}
          />
        ))}
      </div>
    </div>
  );
}
