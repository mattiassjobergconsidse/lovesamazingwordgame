/** Width of the playing field in units; every other size is relative to it. */
export const TOWER_FIELD = 100;
/** Height of one floor in the same units. */
export const FLOOR_HEIGHT = 10;
/** Width of the ground floor, and the widest a block can get again. */
export const BASE_WIDTH = 38;
/** Reaching this many floors wins, which keeps a game under two minutes. */
export const TOWER_GOAL = 30;
/** Complete misses a player can make; the last one ends the game. */
export const TOWER_HEARTS = 3;

/** A block this close to the one below counts as perfect and keeps its width. */
const PERFECT_TOLERANCE = 2;
/** From this many perfect blocks in a row the block grows again. */
export const GROW_STREAK = 3;
const GROW_BY = 5;
/** No cut leaves less than this, so the tower never becomes a needle. */
const MIN_WIDTH = 7;
/** After a miss the top is rebuilt at least this wide, so one mistake does not ruin the game. */
const RESCUE_WIDTH = 16;
/** How close the centre of the swinging block gets to the sides. */
const SWING_MARGIN = 10;
/** How long an effect stays; it covers the longest effect animation. */
const EFFECT_MS = 900;

const FLOOR_POINTS = 10;
const PERFECT_POINTS = 20;
const STREAK_POINTS = 5;

/** Pace of a game. */
export interface TowerConfig {
  /** Units per second of the swinging block on the first floor. */
  readonly firstSpeed: number;
  readonly speedPerFloor: number;
  readonly maxSpeed: number;
}

/** The pace for most players. */
export const NORMAL_TOWER: TowerConfig = {
  firstSpeed: 45,
  speedPerFloor: 2,
  maxSpeed: 90,
};

/** A constant, slow pace for `prefers-reduced-motion`. */
export const GENTLE_TOWER: TowerConfig = {
  firstSpeed: 30,
  speedPerFloor: 0,
  maxSpeed: 30,
};

/** One floor of the tower; `x` is its centre. */
export interface TowerBlock {
  readonly x: number;
  readonly width: number;
}

/** What happened when a block was dropped. */
export type TowerEffectKind = "drop" | "perfect" | "miss";

/** A short-lived event to draw and to sound. */
export interface TowerEffect {
  readonly id: number;
  readonly kind: TowerEffectKind;
  readonly points: number;
  /** Floor the block was dropped on, 0 being the ground floor. */
  readonly floor: number;
  /** The piece that did not land on the tower and falls down, if any. */
  readonly scrap: TowerBlock | null;
  readonly ageMs: number;
}

/** Immutable state of a Tower Stack game. */
export interface TowerState {
  readonly status: "playing" | "over" | "won";
  /** From the ground floor up. */
  readonly blocks: readonly TowerBlock[];
  /** The swinging block and the way it moves. */
  readonly swing: TowerBlock & { readonly direction: -1 | 1 };
  readonly hearts: number;
  readonly score: number;
  /** Perfect blocks in a row. */
  readonly streak: number;
  readonly bestStreak: number;
  readonly effects: readonly TowerEffect[];
  readonly nextEffectId: number;
}

/** Starts a game with the ground floor in place and the first block swinging in. */
export function createTowerGame(): TowerState {
  return {
    status: "playing",
    blocks: [{ x: TOWER_FIELD / 2, width: BASE_WIDTH }],
    swing: { x: SWING_MARGIN, width: BASE_WIDTH, direction: 1 },
    hearts: TOWER_HEARTS,
    score: 0,
    streak: 0,
    bestStreak: 0,
    effects: [],
    nextEffectId: 1,
  };
}

/** Floors built by the player; the ground floor does not count. */
export function floorsBuilt(state: TowerState): number {
  return state.blocks.length - 1;
}

/** Units per second the block swings at, faster the higher the tower is. */
export function swingSpeed(floors: number, config: TowerConfig): number {
  return Math.min(
    config.maxSpeed,
    config.firstSpeed + floors * config.speedPerFloor,
  );
}

/**
 * Moves the swinging block and ages the effects.
 *
 * @param dtMs Time since the previous step.
 */
export function tickTower(
  state: TowerState,
  dtMs: number,
  config: TowerConfig,
): TowerState {
  const effects = state.effects
    .map((effect) => ({ ...effect, ageMs: effect.ageMs + dtMs }))
    .filter((effect) => effect.ageMs < EFFECT_MS);
  if (state.status !== "playing") {
    return { ...state, effects };
  }
  const { swing } = state;
  const distance = (swingSpeed(floorsBuilt(state), config) * dtMs) / 1000;
  const x = swing.x + swing.direction * distance;
  const min = SWING_MARGIN;
  const max = TOWER_FIELD - SWING_MARGIN;
  return {
    ...state,
    effects,
    swing:
      x <= min
        ? { ...swing, x: min, direction: 1 }
        : x >= max
          ? { ...swing, x: max, direction: -1 }
          : { ...swing, x },
  };
}

/** The next block comes in from the other side each time, so the rhythm varies. */
function nextSwing(width: number, floors: number): TowerState["swing"] {
  return floors % 2 === 0
    ? { x: SWING_MARGIN, width, direction: 1 }
    : { x: TOWER_FIELD - SWING_MARGIN, width, direction: -1 };
}

function addEffect(
  state: TowerState,
  effect: Omit<TowerEffect, "id" | "ageMs" | "floor">,
): Pick<TowerState, "effects" | "nextEffectId"> {
  return {
    effects: [
      ...state.effects,
      {
        ...effect,
        id: state.nextEffectId,
        floor: state.blocks.length,
        ageMs: 0,
      },
    ],
    nextEffectId: state.nextEffectId + 1,
  };
}

/** A block that missed the tower costs a heart, but the top is rebuilt wide enough to recover. */
function missBlock(state: TowerState, top: TowerBlock): TowerState {
  const hearts = state.hearts - 1;
  const width = Math.max(top.width, RESCUE_WIDTH);
  return {
    ...state,
    ...addEffect(state, {
      kind: "miss",
      points: 0,
      scrap: { x: state.swing.x, width: state.swing.width },
    }),
    blocks: [...state.blocks.slice(0, -1), { x: top.x, width }],
    hearts,
    streak: 0,
    status: hearts === 0 ? "over" : "playing",
    swing: nextSwing(width, state.blocks.length),
  };
}

/** Puts a block on the tower and prepares the next one. */
function placeBlock(
  state: TowerState,
  block: TowerBlock,
  effect: Pick<TowerEffect, "kind" | "points" | "scrap">,
  streak: number,
): TowerState {
  const blocks = [...state.blocks, block];
  const floors = blocks.length - 1;
  return {
    ...state,
    ...addEffect(state, effect),
    blocks,
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
    score: state.score + effect.points,
    status: floors >= TOWER_GOAL ? "won" : "playing",
    swing: nextSwing(block.width, floors),
  };
}

/** Points for a perfect block; a streak makes every next one worth more. */
function perfectPoints(streak: number): number {
  return PERFECT_POINTS + (streak - 1) * STREAK_POINTS;
}

/**
 * Drops the swinging block. What hangs over the edge is cut off; a perfect drop
 * keeps the width, and {@link GROW_STREAK} or more in a row make it grow.
 */
export function dropBlock(state: TowerState): TowerState {
  const top = state.blocks.at(-1);
  if (state.status !== "playing" || top === undefined) {
    return state;
  }
  const { swing } = state;
  const offset = swing.x - top.x;
  const left = Math.max(swing.x - swing.width / 2, top.x - top.width / 2);
  const right = Math.min(swing.x + swing.width / 2, top.x + top.width / 2);
  if (right <= left) {
    return missBlock(state, top);
  }
  if (Math.abs(offset) <= PERFECT_TOLERANCE) {
    const streak = state.streak + 1;
    const grown = swing.width + (streak >= GROW_STREAK ? GROW_BY : 0);
    return placeBlock(
      state,
      { x: top.x, width: Math.min(BASE_WIDTH, grown) },
      { kind: "perfect", points: perfectPoints(streak), scrap: null },
      streak,
    );
  }
  const cut = swing.width - (right - left);
  return placeBlock(
    state,
    { x: (left + right) / 2, width: Math.max(MIN_WIDTH, right - left) },
    {
      kind: "drop",
      points: FLOOR_POINTS,
      scrap: {
        x: offset > 0 ? right + cut / 2 : left - cut / 2,
        width: cut,
      },
    },
    0,
  );
}
