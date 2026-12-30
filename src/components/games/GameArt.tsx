import type { GameId } from "../../core/gameUnlock";
import { useSettings } from "../../hooks/useSettings";
import { MASCOT_IMAGES } from "../common/mascotImages";
import { CatchItemArt } from "./CatchItemArt";

/** Decorative picture that shows at a glance what a mini-game is about (NH-11). */
export function GameArt({ game }: { readonly game: GameId }) {
  const { settings } = useSettings();
  const mascot = <img src={MASCOT_IMAGES[settings.mascot]} alt="" />;
  return (
    <div className="game-art" data-game={game} aria-hidden="true">
      {game === "memory" && (
        <>
          <span className="game-art-card">?</span>
          <span className="game-art-card game-art-card-front">{mascot}</span>
          <span className="game-art-card">?</span>
        </>
      )}
      {game === "catch" && (
        <>
          <CatchItemArt kind="apple" />
          <CatchItemArt kind="golden" />
          <CatchItemArt kind="bomb" />
        </>
      )}
      {game === "simon" && (
        <span className="game-art-pads">
          <span data-pad="0" />
          <span data-pad="1" />
          <span data-pad="2" />
          <span data-pad="3" />
        </span>
      )}
    </div>
  );
}
