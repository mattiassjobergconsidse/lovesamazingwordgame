import type { GameId } from "../../core/gameUnlock";
import { useSettings } from "../../hooks/useSettings";
import { MASCOT_IMAGES } from "../common/mascotImages";
import { BubbleArt } from "./BubbleArt";
import { CatchItemArt } from "./CatchItemArt";
import { DRAGON_MASCOT } from "./dragonMascot";
import { GolfFlag } from "./GolfFlag";
import { GolfMillArt } from "./GolfMillArt";
import { HopCloudArt } from "./HopCloudArt";
import { HopStar } from "./HopStar";
import { IceHole } from "./IceHole";
import { IceIgloo } from "./IceIgloo";
import { IceRock } from "./IceRock";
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
      {game === "hop" && (
        <svg className="game-art-scene" viewBox="0 0 100 60">
          <HopCloudArt kind="cloud" x={22} y={46} width={28} />
          <HopCloudArt kind="spring" x={54} y={36} width={24} />
          <HopCloudArt kind="fragile" x={84} y={50} width={22} />
          <HopStar x={80} y={14} />
          <image
            href={MASCOT_IMAGES[settings.mascot]}
            x={42}
            y={3}
            width={24}
            height={24}
          />
        </svg>
      )}
      {game === "bubble" && (
        <svg className="game-art-scene" viewBox="0 0 100 60">
          {([0, 1, 1, 2, 3] as const).map((shot, index) => (
            <BubbleArt
              key={index}
              shot={shot}
              x={18 + index * 16}
              y={12}
              r={8}
            />
          ))}
          {([3, 1, 0, 2] as const).map((shot, index) => (
            <BubbleArt
              key={index}
              shot={shot}
              x={26 + index * 16}
              y={26}
              r={8}
            />
          ))}
          <BubbleArt shot={1} x={50} y={50} r={8} />
        </svg>
      )}
      {game === "ice" && (
        <svg className="game-art-scene" viewBox="0 0 60 36">
          <IceRock cell={{ x: 0.3, y: 2.2 }} />
          <IceIgloo cell={{ x: 4.4, y: 1 }} />
          <IceHole cell={{ x: 2.8, y: 2.4 }} />
          <image
            href={MASCOT_IMAGES[settings.mascot]}
            x={14}
            y={4}
            width={18}
            height={18}
          />
        </svg>
      )}
      {game === "golf" && (
        <svg className="game-art-scene" viewBox="0 0 60 36">
          <GolfFlag at={{ x: 46, y: 24 }} />
          <GolfMillArt
            mill={{ x: 28, y: 17, blade: 12, periodMs: 1 }}
            machineMs={0.1}
          />
          <circle
            cx="11"
            cy="27"
            r="3"
            fill="var(--game-white)"
            stroke="var(--game-ink)"
          />
        </svg>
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
