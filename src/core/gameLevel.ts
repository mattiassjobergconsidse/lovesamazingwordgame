/** Difficulty the player can choose in some mini-games (NH-11, NH-20), from easy to hard. */
export const GAME_LEVELS = ["easy", "medium", "hard"] as const;

/** Identifier of one difficulty. */
export type GameLevel = (typeof GAME_LEVELS)[number];
