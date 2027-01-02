import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { pickBossMascot } from "../../core/bossBattle";
import {
  FOUR_ROUNDS,
  canDrop,
  createFourGame,
  dropDisc,
  isMatchOver,
  matchResult,
  nextRound,
  pickRivalColumn,
  type FourSide,
  type FourState,
  type FourStatus,
} from "../../core/fourGame";
import type { GameLevel } from "../../core/gameLevel";
import { fourStars } from "../../core/gameScore";
import type { GameSoundId } from "../../core/gameSounds";
import { useDelayedFlag } from "../../hooks/useDelayedFlag";
import { useSettings } from "../../hooks/useSettings";
import { useI18n, type MessageKey } from "../../i18n";
import { MASCOT_IMAGES } from "../common/mascotImages";
import { FourColumn } from "./FourColumn";
import { GameResult } from "./GameResult";
import type { GameProps } from "./gameProps";
import "./four.css";

/** The rival takes its time, so the player can see what happens. */
const THINK_MS = 1000;
const FINALE_MS = 2400;

const MOVE_SOUNDS: Readonly<Record<FourStatus, GameSoundId>> = {
  playing: "disc",
  won: "golden",
  lost: "lose",
  draw: "match",
};

const THINKING: readonly MessageKey[] = [
  "game.four.think.1",
  "game.four.think.2",
  "game.four.think.3",
];

const rng = () => Math.random();

/** What the rival says about the state of the round. */
function rivalMessage({
  status,
  turn,
  board,
  lastMove,
}: FourState): MessageKey {
  if (status !== "playing") {
    return `game.four.${status}`;
  }
  if (turn === "player") {
    return lastMove === null ? "game.four.turn" : "game.four.played";
  }
  const discs = board.flat().length;
  // Every second disc is the rival's, so halving gives each of its turns its own line.
  return (
    THINKING[Math.floor(discs / 2) % THINKING.length] ?? "game.four.think.1"
  );
}

interface FourGameProps extends GameProps {
  readonly level: GameLevel;
}

/** Four in a Row against another mascot, the best of three rounds (NH-20). */
export function FourGame({ level, reducedMotion, play }: FourGameProps) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const [rival] = useState(() => pickBossMascot(settings.mascot, rng));
  const [state, setState] = useState(() => createFourGame(level));
  const boardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const { board, turn, status, lastMove, line } = state;
  const isRivalTurn = status === "playing" && turn === "rival";
  const matchOver = isMatchOver(state);
  const showNext = status !== "playing" && !matchOver;
  const showResult = useDelayedFlag(matchOver, FINALE_MS);
  const name = t(`mascot.name.${rival}`);

  const makeMove = (column: number) => {
    const next = dropDisc(state, column);
    if (next !== state) {
      play(MOVE_SOUNDS[next.status]);
      setState(next);
    }
  };

  const playRival = useEffectEvent(() => {
    const column = pickRivalColumn(board, level, rng);
    if (column !== null) {
      makeMove(column);
    }
  });
  useEffect(() => {
    if (!isRivalTurn) {
      return;
    }
    const id = window.setTimeout(() => {
      playRival();
    }, THINK_MS);
    return () => {
      window.clearTimeout(id);
    };
  }, [isRivalTurn]);

  const focusColumn = (column: number) => {
    const columns =
      boardRef.current?.querySelectorAll<HTMLButtonElement>(".four-column");
    columns?.[column]?.focus();
  };
  useEffect(() => {
    // The middle column is the best place to start.
    focusColumn(3);
  }, [state.round]);
  useEffect(() => {
    if (showNext) {
      nextRef.current?.focus();
    }
  }, [showNext]);

  const canPlay = (column: number) =>
    status === "playing" && turn === "player" && canDrop(board, column);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const columns = Array.from(
      event.currentTarget.querySelectorAll(".four-column"),
    );
    const current = columns.findIndex(
      (column) => column === document.activeElement,
    );
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const step = event.key === "ArrowLeft" ? -1 : 1;
      focusColumn((current + step + columns.length) % columns.length);
      return;
    }
    const column = Number(event.key) - 1;
    if (!event.repeat && board[column] !== undefined && canPlay(column)) {
      focusColumn(column);
      makeMove(column);
    }
  };

  const renderFace = (side: FourSide) => (
    <img
      src={MASCOT_IMAGES[side === "player" ? settings.mascot : rival]}
      alt=""
      draggable={false}
    />
  );

  const describeColumn = (column: number, discs: readonly FourSide[]) =>
    t("game.four.column", {
      column: column + 1,
      discs:
        discs.length === 0
          ? t("game.four.empty")
          : discs
              .map((side) => (side === "player" ? t("game.four.you") : name))
              .join(", "),
    });

  const wins = t("game.four.wins", {
    player: state.playerWins,
    rival: state.rivalWins,
    name,
  });
  if (showResult) {
    return (
      <GameResult
        message={t(`game.four.match.${matchResult(state)}`, { name })}
        detail={wins}
        stars={fourStars(state)}
        scoreKey="four"
        value={state.score}
        bestLabel="game.best.points"
        reducedMotion={reducedMotion}
        play={play}
      />
    );
  }

  return (
    <div className="game-play">
      <div className="game-hud">
        <span className="game-chip">
          {t("game.four.round", { round: state.round, rounds: FOUR_ROUNDS })}
        </span>
        <span className="game-chip">{wins}</span>
        <span className="game-chip">
          {t("game.catch.score", { score: state.score })}
        </span>
      </div>
      <div className="four-rival" data-mood={status}>
        <img src={MASCOT_IMAGES[rival]} alt="" draggable={false} />
        <p role="status">
          {t(rivalMessage(state), { column: (lastMove?.column ?? 0) + 1 })}
        </p>
      </div>
      <div
        ref={boardRef}
        className="four-board"
        role="group"
        aria-label={t("game.four.board")}
        data-turn={status === "playing" ? turn : "none"}
        onKeyDown={onKeyDown}
      >
        {board.map((discs, column) => (
          <FourColumn
            // Columns never move, so their position is their identity.
            key={column}
            label={describeColumn(column, discs)}
            discs={discs}
            winningRows={line
              .filter((cell) => cell.column === column)
              .map((cell) => cell.row)}
            canPlay={canPlay(column)}
            isLastMove={lastMove?.column === column}
            renderFace={renderFace}
            onDrop={() => {
              if (canPlay(column)) {
                makeMove(column);
              }
            }}
          />
        ))}
      </div>
      <div className="four-next">
        {showNext && (
          <button
            ref={nextRef}
            type="button"
            className="button"
            onClick={() => {
              setState(nextRound(state));
            }}
          >
            {t("game.four.next")}
          </button>
        )}
      </div>
    </div>
  );
}
