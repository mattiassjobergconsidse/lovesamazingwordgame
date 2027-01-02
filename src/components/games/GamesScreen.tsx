import { featuredScore } from "../../core/gameScore";
import { GAME_GROUPS, GAME_IDS, type GameId } from "../../core/gameUnlock";
import { useGameAccess } from "../../hooks/useGameAccess";
import { useGameScores } from "../../hooks/useGameScores";
import { useI18n } from "../../i18n";
import { navigate } from "../../router";
import "../common/common.css";
import { GameCard } from "./GameCard";
import "./games.css";

/** Opens one of the games that can be played right now. */
function openRandomGame(games: readonly GameId[]) {
  const game = games[Math.floor(Math.random() * games.length)];
  if (game !== undefined) {
    navigate({ name: "game", game });
  }
}

/**
 * Hub of the mini-games, grouped by kind. They are locked until a play is
 * earned, apart from the free first try of the newer ones (NH-11, NH-20).
 */
export function GamesScreen() {
  const { t } = useI18n();
  const { hasPlay, accessTo } = useGameAccess();
  const scores = useGameScores();
  const playable = GAME_IDS.filter((game) => accessTo(game) !== "locked");

  return (
    <div className="games-screen">
      <h1 tabIndex={-1}>{t("nav.games")}</h1>
      <p className="games-summary" role="status">
        {t(hasPlay ? "games.ready" : "games.locked")}
      </p>
      {GAME_IDS.some((game) => accessTo(game) === "free") && (
        <p className="games-free">
          <span aria-hidden="true">🎁 </span>
          {t("games.free")}
        </p>
      )}
      {playable.length > 1 && (
        <button
          type="button"
          className="button games-surprise"
          onClick={() => {
            openRandomGame(playable);
          }}
        >
          <span aria-hidden="true">🎲 </span>
          {t("games.surprise")}
        </button>
      )}
      {GAME_GROUPS.map(({ id, games }) => (
        <section key={id} aria-labelledby={`games-${id}`}>
          <h2 id={`games-${id}`} className="games-group">
            {t(`games.group.${id}`)}
          </h2>
          <ul className="games-grid" aria-labelledby={`games-${id}`}>
            {games.map((game) => (
              <GameCard
                key={game}
                game={game}
                access={accessTo(game)}
                featured={featuredScore(game, scores)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
