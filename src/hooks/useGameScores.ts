import { useState } from "react";
import type { GameScores } from "../core/gameScore";
import { loadGameScores } from "../storage/gameScoresStore";

/** The best mini-game results as they were when the screen opened (NH-11). */
export function useGameScores(): GameScores {
  const [scores] = useState(() => loadGameScores());
  return scores;
}
