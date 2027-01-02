import { useCallback, useState } from "react";
import { gameAccess, type GameAccess, type GameId } from "../core/gameUnlock";
import { loadTriedGames, saveTriedGame } from "../storage/triedGamesStore";
import { useGameUnlock } from "./useGameUnlock";

/** Which mini-games can be played now, and how to use up a play. */
export interface GameAccessState {
  /** Whether an earned play is waiting. */
  readonly hasPlay: boolean;
  readonly accessTo: (game: GameId) => GameAccess;
  /** Uses up the free try of the game or, without one, the earned play (NH-11, NH-20). */
  readonly start: (game: GameId) => void;
}

/** Combines the earned play with the free first try of the newer games (NH-20). */
export function useGameAccess(): GameAccessState {
  const { unlock, consume } = useGameUnlock();
  const [tried, setTried] = useState(() => loadTriedGames());

  const accessTo = useCallback(
    (game: GameId) => gameAccess(game, unlock, tried),
    [unlock, tried],
  );
  const start = useCallback(
    (game: GameId) => {
      if (accessTo(game) === "free") {
        saveTriedGame(game);
        setTried((current) => [...current, game]);
      } else {
        consume();
      }
    },
    [accessTo, consume],
  );
  return { hasPlay: unlock !== null, accessTo, start };
}
