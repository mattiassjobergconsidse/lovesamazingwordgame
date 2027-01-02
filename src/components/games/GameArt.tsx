import type { GameId } from "../../core/gameUnlock";
import { useSettings } from "../../hooks/useSettings";
import { MASCOT_IMAGES } from "../common/mascotImages";
import { CatchItemArt } from "./CatchItemArt";
import { DRAGON_MASCOT } from "./dragonMascot";
import { TowerFloor } from "./TowerFloor";
import "./four.css";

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
      {game === "tower" && (
        <svg className="game-art-tower" viewBox="0 0 100 60">
          <TowerFloor block={{ x: 50, width: 38 }} floor={0} y={50} />
          <TowerFloor block={{ x: 49, width: 36 }} floor={1} y={40} />
          <TowerFloor block={{ x: 51, width: 32 }} floor={2} y={30} />
          <TowerFloor block={{ x: 62, width: 32 }} floor={3} y={16} />
        </svg>
      )}
      {game === "dragon" && (
        <>
          <span className="game-art-tail" />
          <span className="game-art-tail" />
          <img
            className="game-art-drake"
            src={MASCOT_IMAGES[DRAGON_MASCOT]}
            alt=""
          />
          <CatchItemArt kind="apple" />
        </>
      )}
      {game === "four" && (
        <span className="game-art-discs">
          {["rival", "player", "player", "player", "player"].map(
            (side, index) => (
              <span key={index} className="four-disc" data-side={side}>
                {side === "player" && mascot}
              </span>
            ),
          )}
        </span>
      )}
    </div>
  );
}
