import type { featuredScore } from "../../core/gameScore";
import type { GameAccess, GameId } from "../../core/gameUnlock";
import { useI18n } from "../../i18n";
import { routeToHash } from "../../router";
import { GameArt } from "./GameArt";
import { GameBestLabel } from "./GameBestLabel";

interface GameCardProps {
  readonly game: GameId;
  readonly access: GameAccess;
  readonly featured: ReturnType<typeof featuredScore>;
}

/** One game on the Games page, with a way in when it can be played (NH-11, NH-20). */
export function GameCard({ game, access, featured }: GameCardProps) {
  const { t } = useI18n();
  return (
    <li
      className={
        access === "locked"
          ? "game-card card game-card-locked"
          : "game-card card"
      }
      data-testid={`game-${game}`}
    >
      <GameArt game={game} />
      <h3>
        {t(`game.${game}.name`)}
        {access === "free" && (
          <>
            {" "}
            <span className="game-new">{t("games.status.new")}</span>
          </>
        )}
      </h3>
      <p>{t(`game.${game}.desc`)}</p>
      <GameBestLabel featured={featured} />
      {access === "locked" ? (
        <p className="game-card-status">
          <span aria-hidden="true">🔒 </span>
          {t("games.status.locked")}
        </p>
      ) : (
        <a className="button" href={routeToHash({ name: "game", game })}>
          {t(access === "free" ? "game.try" : "game.play")}
        </a>
      )}
    </li>
  );
}
