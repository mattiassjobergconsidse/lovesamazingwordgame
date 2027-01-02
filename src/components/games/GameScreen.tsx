import { useEffect, useRef, useState } from "react";
import { GAME_EMOJIS, type GameId } from "../../core/gameUnlock";
import type { GameLevel } from "../../core/gameLevel";
import { MEMORY_LAYOUTS } from "../../core/memoryGame";
import { useGameSound } from "../../hooks/useGameSound";
import { useGameAccess } from "../../hooks/useGameAccess";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { useI18n } from "../../i18n";
import { routeToHash } from "../../router";
import { AppErrorBoundary } from "../common/AppErrorBoundary";
import "../common/common.css";
import { BubbleGame } from "./BubbleGame";
import { CatchGame } from "./CatchGame";
import { Countdown } from "./Countdown";
import { DragonGame } from "./DragonGame";
import { FourGame } from "./FourGame";
import { GameArt } from "./GameArt";
import type { GameProps } from "./gameProps";
import { GolfGame } from "./GolfGame";
import { HopGame } from "./HopGame";
import { IceGame } from "./IceGame";
import { LevelPicker } from "./LevelPicker";
import { MemoryGame } from "./MemoryGame";
import { SimonGame } from "./SimonGame";
import { SoundToggle } from "./SoundToggle";
import { TowerGame } from "./TowerGame";
import "./games.css";

interface GameScreenProps {
  readonly game: GameId;
}

interface GameBodyProps extends GameScreenProps, GameProps {
  readonly level: GameLevel;
}

function GameBody({ game, level, ...props }: GameBodyProps) {
  switch (game) {
    case "memory":
      return <MemoryGame level={level} {...props} />;
    case "catch":
      return <CatchGame {...props} />;
    case "simon":
      return <SimonGame {...props} />;
    case "tower":
      return <TowerGame {...props} />;
    case "dragon":
      return <DragonGame {...props} />;
    case "hop":
      return <HopGame {...props} />;
    case "bubble":
      return <BubbleGame {...props} />;
    case "ice":
      return <IceGame {...props} />;
    case "golf":
      return <GolfGame {...props} />;
    case "four":
      return <FourGame level={level} {...props} />;
  }
}

/**
 * One mini-game: instructions, a countdown, then the game. Pressing Start uses
 * up the free try or the earned play, so a skipped unlock survives until it is
 * really played (NH-11, NH-20).
 */
export function GameScreen({ game }: GameScreenProps) {
  const { t } = useI18n();
  const { accessTo, start } = useGameAccess();
  const access = accessTo(game);
  const reducedMotion = useReducedMotion();
  const { play, ...sound } = useGameSound();
  const [phase, setPhase] = useState<"ready" | "countdown" | "playing">(
    "ready",
  );
  const screenRef = useRef<HTMLDivElement>(null);
  const [level, setLevel] = useState<GameLevel>("easy");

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
      {phase === "ready" && access === "locked" && (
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
      {phase === "ready" && access !== "locked" && (
        <div className="game-intro card">
          <GameArt game={game} />
          <p className="game-intro-text">{t(`game.${game}.desc`)}</p>
          <p>{t(`game.${game}.how`)}</p>
          {game === "memory" && (
            <LevelPicker
              level={level}
              onChange={setLevel}
              describe={(option) =>
                t("game.memory.level.cards", {
                  cards: MEMORY_LAYOUTS[option].pairs * 2,
                })
              }
            />
          )}
          {game === "four" && (
            <LevelPicker
              level={level}
              onChange={setLevel}
              describe={(option) => t(`game.four.level.${option}`)}
            />
          )}
          <button
            type="button"
            className="button game-start"
            onClick={() => {
              start(game);
              setPhase("countdown");
            }}
          >
            {t("game.start")}
          </button>
          <p className="game-hint">
            {t(access === "free" ? "game.start.free" : "game.start.once")}
          </p>
        </div>
      )}
    </div>
  );
}
