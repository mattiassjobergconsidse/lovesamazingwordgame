import { useEffect, useRef, useState } from "react";
import { GAME_EMOJIS, type GameId } from "../../core/gameUnlock";
import type { MemoryLevel } from "../../core/memoryGame";
import { useGameSound } from "../../hooks/useGameSound";
import { useGameUnlock } from "../../hooks/useGameUnlock";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { useI18n } from "../../i18n";
import { routeToHash } from "../../router";
import { AppErrorBoundary } from "../common/AppErrorBoundary";
import "../common/common.css";
import { CatchGame } from "./CatchGame";
import { Countdown } from "./Countdown";
import { GameArt } from "./GameArt";
import type { GameProps } from "./gameProps";
import { LevelPicker } from "./LevelPicker";
import { MemoryGame } from "./MemoryGame";
import { SimonGame } from "./SimonGame";
import { SoundToggle } from "./SoundToggle";
import "./games.css";

interface GameScreenProps {
  readonly game: GameId;
}

interface GameBodyProps extends GameScreenProps, GameProps {
  readonly level: MemoryLevel;
}

function GameBody({ game, level, ...props }: GameBodyProps) {
  switch (game) {
    case "memory":
      return <MemoryGame level={level} {...props} />;
    case "catch":
      return <CatchGame {...props} />;
    case "simon":
      return <SimonGame {...props} />;
  }
}

/**
 * One mini-game: instructions, a countdown, then the game. Pressing Start uses
 * up the unlocked play, so a skipped unlock survives until it is really played (NH-11).
 */
export function GameScreen({ game }: GameScreenProps) {
  const { t } = useI18n();
  const { unlock, consume } = useGameUnlock();
  const reducedMotion = useReducedMotion();
  const { play, ...sound } = useGameSound();
  const [phase, setPhase] = useState<"ready" | "countdown" | "playing">(
    "ready",
  );
  const screenRef = useRef<HTMLDivElement>(null);
  const [level, setLevel] = useState<MemoryLevel>("easy");

  useEffect(() => {
    // The app header fills a third of a phone screen, so make room for the game.
    if (phase !== "ready") {
      screenRef.current?.scrollIntoView();
    }
  }, [phase]);

  return (
    <div ref={screenRef} className="game-screen" data-game={game}>
      <div className="game-title">
        <h1 tabIndex={-1}>
          <span className="mode-emoji" aria-hidden="true">
            {GAME_EMOJIS[game]}
          </span>
          {t(`game.${game}.name`)}
        </h1>
        <div className="game-title-actions">
          <SoundToggle {...sound} />
          {phase !== "ready" && (
            // The app navigation is hidden on phones while a game runs.
            <a
              className="icon-button game-quit"
              href={routeToHash({ name: "games" })}
              aria-label={t("game.quit")}
            >
              <span aria-hidden="true">✕</span>
            </a>
          )}
        </div>
      </div>
      {phase === "playing" && (
        <AppErrorBoundary>
          <GameBody
            game={game}
            level={level}
            reducedMotion={reducedMotion}
            play={play}
          />
        </AppErrorBoundary>
      )}
      {phase === "countdown" && (
        <Countdown
          play={play}
          onDone={() => {
            setPhase("playing");
          }}
        />
      )}
      {phase === "ready" && unlock === null && (
        <>
          <p>{t("game.locked")}</p>
          <a
            className="button button-secondary"
            href={routeToHash({ name: "games" })}
          >
            {t("game.back")}
          </a>
        </>
      )}
      {phase === "ready" && unlock !== null && (
        <div className="game-intro card">
          <GameArt game={game} />
          <p className="game-intro-text">{t(`game.${game}.desc`)}</p>
          <p>{t(`game.${game}.how`)}</p>
          {game === "memory" && (
            <LevelPicker level={level} onChange={setLevel} />
          )}
          <button
            type="button"
            className="button game-start"
            onClick={() => {
              consume();
              setPhase("countdown");
            }}
          >
            {t("game.start")}
          </button>
          <p className="game-hint">{t("game.start.once")}</p>
        </div>
      )}
    </div>
  );
}
