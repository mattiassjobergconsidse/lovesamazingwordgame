import { useEffect, useEffectEvent, useState } from "react";
import type { GameSoundId } from "../../core/gameSounds";
import { useI18n } from "../../i18n";

const FIRST_NUMBER = 3;
const STEP_MS = 700;

interface CountdownProps {
  readonly play: (sound: GameSoundId) => void;
  readonly onDone: () => void;
}

/** 3, 2, 1, Go! Gives the player time to get their hands ready (NH-11). */
export function Countdown({ play, onDone }: CountdownProps) {
  const { t } = useI18n();
  const [count, setCount] = useState(FIRST_NUMBER);
  const playStep = useEffectEvent((step: number) => {
    play(step === 0 ? "go" : "countdown");
  });
  const finish = useEffectEvent(onDone);

  useEffect(() => {
    playStep(count);
    const id = window.setTimeout(() => {
      if (count === 0) {
        finish();
      } else {
        setCount(count - 1);
      }
    }, STEP_MS);
    return () => {
      window.clearTimeout(id);
    };
  }, [count]);

  return (
    <div className="game-countdown" role="status">
      {/* A new key restarts the pop animation for every number. */}
      <span key={count} className="game-countdown-number" data-count={count}>
        {count === 0 ? t("game.go") : count}
      </span>
    </div>
  );
}
