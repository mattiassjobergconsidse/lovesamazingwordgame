/** The unlockable mini-games (NH-11, NH-20). */
export const GAME_IDS = [
  "memory",
  "catch",
  "simon",
  "tower",
  "dragon",
  "four",
  "hop",
  "bubble",
  "ice",
  "golf",
] as const;

/** Identifier of one mini-game. */
export type GameId = (typeof GAME_IDS)[number];

/** Emoji shown next to each game. */
export const GAME_EMOJIS: Readonly<Record<GameId, string>> = {
  memory: "🧠",
  catch: "🧺",
  simon: "🎵",
  tower: "🏗️",
  dragon: "🐲",
  four: "🔴",
  hop: "☁️",
  bubble: "🫧",
  ice: "🐧",
  golf: "⛳",
};

/** One kind of game on the Games page. */
export type GameGroupId = "action" | "timing" | "thinking";

/** The games by kind, in display order; every game is in exactly one group (NH-20). */
export const GAME_GROUPS: readonly {
  readonly id: GameGroupId;
  readonly games: readonly GameId[];
}[] = [
  { id: "action", games: ["catch", "dragon", "hop"] },
  { id: "timing", games: ["tower", "bubble", "golf"] },
  { id: "thinking", games: ["memory", "simon", "four", "ice"] },
];

/** Games that can be tried once without an earned play (NH-20). */
const FREE_TRY_GAMES: readonly GameId[] = [
  "tower",
  "dragon",
  "four",
  "hop",
  "bubble",
  "ice",
  "golf",
];

/** How a game can be played now: as the free first try, with an earned play, or not at all. */
export type GameAccess = "free" | "earned" | "locked";

/**
 * Decides how a game can be played. The free try goes first, so an earned play is never wasted on it.
 *
 * @param game The game.
 * @param unlock The earned play, `null` when there is none.
 * @param tried Games whose free try has been used.
 */
export function gameAccess(
  game: GameId,
  unlock: GameUnlock | null,
  tried: readonly GameId[],
): GameAccess {
  if (FREE_TRY_GAMES.includes(game) && !tried.includes(game)) {
    return "free";
  }
  return unlock === null ? "locked" : "earned";
}

/**
 * Validates the stored list of tried games, dropping anything unknown.
 *
 * @param value Anything read from storage.
 */
export function parseTriedGames(value: unknown): readonly GameId[] {
  return Array.isArray(value)
    ? GAME_IDS.filter((game) => value.includes(game))
    : [];
}

/** Whether `value` is the ID of a mini-game. */
export function isGameId(value: unknown): value is GameId {
  return GAME_IDS.some((id) => id === value);
}

/** One pending play of a mini-game, earned by a perfect session or the daily goal. */
export interface GameUnlock {
  /** Epoch ms when the play was earned. */
  readonly earnedAt: number;
}

/** Shortest session that can earn a play, so tiny sessions cannot be farmed. */
export const MIN_WORDS_FOR_UNLOCK = 5;

/** Modes whose perfect sessions earn a play. */
export const UNLOCK_MODES: readonly string[] = [
  "writing",
  "matching",
  "quiz",
  "hangman",
];

/** What the unlock rule needs to know about a finished session. */
export interface UnlockInput {
  readonly mode: string;
  /** Every word answered correctly on the first try, no hints or "almost". */
  readonly perfect: boolean;
  /** Number of times the user overrode a wrong verdict ("I was right"). */
  readonly overrides: number;
  /** Number of distinct words in the session. */
  readonly total: number;
}

/**
 * Whether a finished session earns a mini-game play: a Writing session of at
 * least {@link MIN_WORDS_FOR_UNLOCK} words where every answer was correct
 * without hints, "almost" or overrides.
 */
export function earnsGameUnlock({
  mode,
  perfect,
  overrides,
  total,
}: UnlockInput): boolean {
  return (
    UNLOCK_MODES.includes(mode) &&
    perfect &&
    overrides === 0 &&
    total >= MIN_WORDS_FOR_UNLOCK
  );
}

/** What the daily-goal reward depends on. */
export interface GoalRewardInput {
  readonly answeredToday: number;
  readonly dailyGoal: number;
  /** Local date key of today. */
  readonly today: string;
  /** Date of the latest reward, `null` when there was none yet. */
  readonly lastRewardDate: string | null;
  /** Plays never add up, so a reward waits until the earlier play is used. */
  readonly hasPendingPlay: boolean;
}

/** Whether reaching the daily goal earns a mini-game play now: once a day, in any mode. */
export function earnsGoalReward({
  answeredToday,
  dailyGoal,
  today,
  lastRewardDate,
  hasPendingPlay,
}: GoalRewardInput): boolean {
  return (
    answeredToday >= dailyGoal && lastRewardDate !== today && !hasPendingPlay
  );
}

/**
 * Records a new earned play. Unlocks never accumulate, so any earlier one is replaced.
 *
 * @param earnedAt Epoch ms of the perfect session.
 */
export function grantUnlock(earnedAt: number): GameUnlock {
  return { earnedAt };
}

/**
 * Validates a stored value.
 *
 * @returns The unlock, or `null` when the value is missing or malformed.
 */
export function parseGameUnlock(value: unknown): GameUnlock | null {
  if (typeof value !== "object" || value === null || !("earnedAt" in value)) {
    return null;
  }
  const earnedAt = value.earnedAt;
  return typeof earnedAt === "number" && Number.isFinite(earnedAt)
    ? { earnedAt }
    : null;
}
