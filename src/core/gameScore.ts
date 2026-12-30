import type { CatchConfig } from "./catchGame";
import type { GameId } from "./gameUnlock";
import { MEMORY_LAYOUTS, MEMORY_LEVELS, type MemoryLevel } from "./memoryGame";
import { SIMON_MAX_ROUNDS } from "./simonGame";

/** A best result is kept for each of these; Memory has one per board size. */
export const SCORE_KEYS = [
  "catch",
  "simon",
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
  return key !== "catch" && key !== "simon";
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

/** Stars for a Simon game: three for winning, two from half-way. */
export function simonStars(rounds: number): Stars {
  if (rounds >= SIMON_MAX_ROUNDS) {
    return 3;
  }
  return rounds >= SIMON_MAX_ROUNDS / 2 ? 2 : 1;
}

/** Stars for a Memory board, by moves needed per pair. */
export function memoryStars(moves: number, level: MemoryLevel): Stars {
  const perPair = moves / MEMORY_LAYOUTS[level].pairs;
  return perPair <= 2 ? 3 : perPair <= 3 ? 2 : 1;
}
