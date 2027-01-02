import { BUBBLE_BOARDS } from "./bubbleGame";
import type { CatchConfig } from "./catchGame";
import { DRAGON_GOAL } from "./dragonGame";
import { matchResult, type FourState } from "./fourGame";
import type { GameId } from "./gameUnlock";
import { COURSE_PAR } from "./golfGame";
import { HOP_GOAL } from "./hopGame";
import { MEMORY_LAYOUTS, MEMORY_LEVELS, type MemoryLevel } from "./memoryGame";
import { SIMON_MAX_ROUNDS } from "./simonGame";
import { TOWER_GOAL } from "./towerGame";

/** A best result is kept for each of these; Memory has one per board size. */
export const SCORE_KEYS = [
  "catch",
  "simon",
  "tower",
  "dragon",
  "four",
  "hop",
  "bubble",
  "ice",
  "golf",
  "memory-easy",
  "memory-medium",
  "memory-hard",
] as const;

/** Identifier of one best result. */
export type ScoreKey = (typeof SCORE_KEYS)[number];

/** The best result per game; games never finished are missing. */
export type GameScores = Readonly<Partial<Record<ScoreKey, number>>>;

/** One to three stars; finishing a game always earns at least one. */
export type Stars = 1 | 2 | 3;

/** The score key of a Memory board size. */
export function memoryScoreKey(level: MemoryLevel): ScoreKey {
  return `memory-${level}`;
}

/** Memory counts moves, so there the lower number wins. */
function isLowerBetter(key: ScoreKey): boolean {
  return key.startsWith("memory-");
}

/**
 * Whether `value` beats the stored best. Points of 0 are never a record.
 *
 * @param key The game.
 * @param value The result just reached: points, or moves for Memory.
 * @param best The stored best, `undefined` when there is none.
 */
export function isNewGameBest(
  key: ScoreKey,
  value: number,
  best: number | undefined,
): boolean {
  if (value <= 0) {
    return false;
  }
  if (best === undefined) {
    return true;
  }
  return isLowerBetter(key) ? value < best : value > best;
}

/**
 * Validates stored scores, dropping unknown games and damaged numbers.
 *
 * @param value Anything read from storage.
 */
export function parseGameScores(value: unknown): GameScores {
  if (typeof value !== "object" || value === null) {
    return {};
  }
  const stored = new Map<string, unknown>(Object.entries(value));
  const scores: Partial<Record<ScoreKey, number>> = {};
  for (const key of SCORE_KEYS) {
    const score = stored.get(key);
    if (typeof score === "number" && Number.isFinite(score) && score > 0) {
      scores[key] = score;
    }
  }
  return scores;
}

/** The best result to show for a game; Memory shows the hardest finished board. */
export function featuredScore(
  game: GameId,
  scores: GameScores,
): { readonly key: ScoreKey; readonly best: number } | null {
  const keys: readonly ScoreKey[] =
    game === "memory" ? MEMORY_LEVELS.map(memoryScoreKey).reverse() : [game];
  for (const key of keys) {
    const best = scores[key];
    if (best !== undefined) {
      return { key, best };
    }
  }
  return null;
}

/** Stars for a Catch round, from the thresholds of its configuration. */
export function catchStars(score: number, config: CatchConfig): Stars {
  const [two, three] = config.starScores;
  return score >= three ? 3 : score >= two ? 2 : 1;
}

/** Three stars for reaching the goal of a game, two from half-way. */
function goalStars(reached: number, goal: number): Stars {
  if (reached >= goal) {
    return 3;
  }
  return reached >= goal / 2 ? 2 : 1;
}

/** Stars for a Simon game, by patterns repeated. */
export function simonStars(rounds: number): Stars {
  return goalStars(rounds, SIMON_MAX_ROUNDS);
}

/** Stars for a Tower Stack game, by floors built. */
export function towerStars(floors: number): Stars {
  return goalStars(floors, TOWER_GOAL);
}

/** Stars for a Hungry Dragon game, by treats eaten. */
export function dragonStars(eaten: number): Stars {
  return goalStars(eaten, DRAGON_GOAL);
}

/** Stars for a Sky Hop game, by height reached. */
export function hopStars(height: number): Stars {
  return goalStars(height, HOP_GOAL);
}

/** Stars for a Bubble Pop game: one more for the first emptied board and for the last. */
export function bubbleStars(boards: number): Stars {
  if (boards >= BUBBLE_BOARDS) {
    return 3;
  }
  return boards > 0 ? 2 : 1;
}

/** Perfectly solved Ice Slide puzzles needed for two and for three stars. */
const ICE_STARS = [2, 4] as const;

/** Stars for an Ice Slide game, by puzzles solved in the fewest possible moves. */
export function iceStars(perfect: number): Stars {
  const [two, three] = ICE_STARS;
  return perfect >= three ? 3 : perfect >= two ? 2 : 1;
}

/** Strokes over par that still give three and two stars. */
const GOLF_STARS = [1, 8] as const;

/** Stars for a Mini Golf game, by all strokes together. */
export function golfStars(strokes: number): Stars {
  const over = strokes - COURSE_PAR;
  const [three, two] = GOLF_STARS;
  return over <= three ? 3 : over <= two ? 2 : 1;
}

/** Stars for a Four in a Row match: three for winning it, two for a tie or a won round. */
export function fourStars(state: FourState): Stars {
  const result = matchResult(state);
  if (result === "won") {
    return 3;
  }
  return result === "draw" || state.playerWins > 0 ? 2 : 1;
}

/** Stars for a Memory board, by moves needed per pair. */
export function memoryStars(moves: number, level: MemoryLevel): Stars {
  const perPair = moves / MEMORY_LAYOUTS[level].pairs;
  return perPair <= 2 ? 3 : perPair <= 3 ? 2 : 1;
}
