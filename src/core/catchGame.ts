import type { Rng } from "./shuffle";

/** The play field is 100 units wide and 100 units tall. */
export const FIELD_SIZE = 100;
/** Width of the basket in field units; the drawn basket has exactly this width. */
export const BASKET_WIDTH = 24;
/** Height of the basket's rim, where items are caught. */
export const BASKET_Y = 82;
/** How far below the rim an item can still be scooped up by a late slide. */
export const CATCH_DEPTH = 5;
/** Height of the grass, where missed items land. */
export const GROUND_Y = 95;
/** Lives a round starts with; catching a bomb costs one. */
export const START_LIVES = 3;
/** Most lives a player can have after collecting hearts. */
export const MAX_LIVES = 4;
/** Field units the basket jumps on a key press, so a quick tap always does something. */
export const KEY_STEP = 3;
/** Field units per second the basket glides while a key is held. */
export const BASKET_SPEED = 95;
/** Points for one ordinary fruit before the combo multiplier. */
export const FRUIT_POINTS = 10;
/** Points for the rare golden apple before the combo multiplier. */
export const GOLDEN_POINTS = 50;
/** Fruits in a row needed for each step of the multiplier. */
export const COMBO_STEP = 5;
/** Highest combo multiplier. */
export const MAX_MULTIPLIER = 4;
/** How long the magnet and the slow-motion clock work. */
export const POWER_MS = 6000;
/** How long a splash or sparkle stays on screen. */
export const EFFECT_MS = 700;

/** Field units per second the magnet drags fruit sideways. */
const MAGNET_PULL = 60;
/** Fall speed factor while the clock is active. */
const SLOW_FACTOR = 0.5;
/** Spawn rate factor of the final rush. */
const RUSH_FACTOR = 2;

/** Ordinary fruits; they differ only in looks. */
export const FRUITS = ["apple", "pear", "orange", "grapes"] as const;

/** Everything that can fall from the sky. */
export type ItemKind =
  (typeof FRUITS)[number] | "golden" | "bomb" | "magnet" | "clock" | "heart";

/** An item currently falling towards the basket. */
export interface FallingItem {
  readonly id: number;
  /** Horizontal centre in field units. */
  readonly x: number;
  /** Vertical position in field units; 0 is the top. */
  readonly y: number;
  readonly kind: ItemKind;
}

/** What just happened to an item; drives sounds and short visual effects. */
export type CatchEffectKind =
  "fruit" | "golden" | "boom" | "splat" | "power" | "heart";

/** A short-lived effect at the place where something happened. */
export interface CatchEffect {
  /** ID of the item that caused it. */
  readonly id: number;
  readonly kind: CatchEffectKind;
  readonly x: number;
  readonly y: number;
  /** Points gained, 0 when the event gives none. */
  readonly points: number;
  readonly ageMs: number;
}

/** Speed and length of a round; the gentle variant is used with reduced motion. */
export interface CatchConfig {
  /** Fall speed in field units per second at the start of the round. */
  readonly speed: number;
  /** Extra speed at the end of the round, as a share of {@link CatchConfig.speed}. */
  readonly ramp: number;
  readonly spawnEveryMs: number;
  readonly durationMs: number;
  /** Length of the bomb-free fruit rain that ends the round. */
  readonly rushMs: number;
  /** Scores needed for two and three stars. */
  readonly starScores: readonly [number, number];
}

/** Standard round settings. */
export const NORMAL_CATCH: CatchConfig = {
  speed: 34,
  ramp: 0.7,
  spawnEveryMs: 850,
  durationMs: 60_000,
  rushMs: 10_000,
  starScores: [600, 1500],
};

/** Slower round for `prefers-reduced-motion`: a steady, calm pace with fewer items. */
export const GENTLE_CATCH: CatchConfig = {
  speed: 20,
  ramp: 0,
  spawnEveryMs: 1500,
  durationMs: 60_000,
  rushMs: 0,
  starScores: [300, 800],
};

/** Direction the player steers: left, not at all or right. */
export type Steering = -1 | 0 | 1;

/** Immutable state of a catch game. */
export interface CatchState {
  readonly status: "playing" | "over";
  /** Horizontal centre of the basket in field units. */
  readonly basketX: number;
  readonly items: readonly FallingItem[];
  readonly effects: readonly CatchEffect[];
  readonly score: number;
  readonly lives: number;
  /** Fruits caught in a row without a miss or a bomb. */
  readonly combo: number;
  readonly bestCombo: number;
  readonly magnetMs: number;
  readonly slowMs: number;
  readonly elapsedMs: number;
  readonly spawnInMs: number;
  readonly nextId: number;
}

/** A fresh game with the basket in the middle. */
export function createCatchGame(): CatchState {
  return {
    status: "playing",
    basketX: FIELD_SIZE / 2,
    items: [],
    effects: [],
    score: 0,
    lives: START_LIVES,
    combo: 0,
    bestCombo: 0,
    magnetMs: 0,
    slowMs: 0,
    elapsedMs: 0,
    spawnInMs: 0,
    nextId: 0,
  };
}

/** Moves the basket to `x`, keeping it inside the field. */
export function setBasketX(state: CatchState, x: number): CatchState {
  const half = BASKET_WIDTH / 2;
  return { ...state, basketX: Math.min(FIELD_SIZE - half, Math.max(half, x)) };
}

/** Moves the basket by `delta` field units. */
export function moveBasket(state: CatchState, delta: number): CatchState {
  return setBasketX(state, state.basketX + delta);
}

/** Score multiplier for a run of `combo` fruits: x1, then +1 per {@link COMBO_STEP}. */
export function comboMultiplier(combo: number): number {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(combo / COMBO_STEP));
}

/** Whether the round is in its final, bomb-free fruit rain. */
export function isRush(state: CatchState, config: CatchConfig): boolean {
  return state.elapsedMs >= config.durationMs - config.rushMs;
}

/** Whether the item is worth points and keeps the combo going. */
export function isFruit(kind: ItemKind): boolean {
  return kind === "golden" || FRUITS.some((fruit) => fruit === kind);
}

/** Shares of the special items; the rest are ordinary fruits. */
const SPECIAL_CHANCES: readonly (readonly [ItemKind, number])[] = [
  ["bomb", 0.18],
  ["golden", 0.05],
  ["magnet", 0.03],
  ["clock", 0.03],
  ["heart", 0.02],
];

function pickKind(roll: number, rush: boolean): ItemKind {
  let limit = 0;
  for (const [kind, chance] of SPECIAL_CHANCES) {
    limit += chance;
    if (roll < limit) {
      // The rush is a pure reward, so it never drops bombs.
      return kind === "bomb" && rush ? "apple" : kind;
    }
  }
  const share = (roll - limit) / (1 - limit);
  return FRUITS[Math.floor(share * FRUITS.length)] ?? "apple";
}

function spawnItem(id: number, rng: Rng, rush: boolean): FallingItem {
  const margin = 8;
  return {
    id,
    x: margin + rng() * (FIELD_SIZE - 2 * margin),
    y: -6,
    kind: pickKind(rng(), rush),
  };
}

/** Moves `x` towards `target` by at most `step`. */
function approach(x: number, target: number, step: number): number {
  return Math.abs(target - x) <= step
    ? target
    : x + Math.sign(target - x) * step;
}

/** Whether an item falling from `fromY` to `toY` passes the open top of the basket. */
function isCaught(item: FallingItem, toY: number, basketX: number): boolean {
  return (
    toY >= BASKET_Y &&
    item.y < BASKET_Y + CATCH_DEPTH &&
    Math.abs(item.x - basketX) <= BASKET_WIDTH / 2
  );
}

type Totals = Pick<
  CatchState,
  "score" | "lives" | "combo" | "bestCombo" | "magnetMs" | "slowMs"
>;

/** Applies a caught item to the totals and says which effect to show. */
function catchItem(
  totals: Totals,
  kind: ItemKind,
): { totals: Totals; effect: CatchEffectKind; points: number } {
  switch (kind) {
    case "bomb":
      return {
        totals: { ...totals, lives: totals.lives - 1, combo: 0 },
        effect: "boom",
        points: 0,
      };
    case "magnet":
      return {
        totals: { ...totals, magnetMs: POWER_MS },
        effect: "power",
        points: 0,
      };
    case "clock":
      return {
        totals: { ...totals, slowMs: POWER_MS },
        effect: "power",
        points: 0,
      };
    case "heart":
      return {
        totals: { ...totals, lives: Math.min(MAX_LIVES, totals.lives + 1) },
        effect: "heart",
        points: 0,
      };
    case "apple":
    case "pear":
    case "orange":
    case "grapes":
    case "golden": {
      const isGolden = kind === "golden";
      const points =
        (isGolden ? GOLDEN_POINTS : FRUIT_POINTS) *
        comboMultiplier(totals.combo);
      const combo = totals.combo + 1;
      return {
        totals: {
          ...totals,
          score: totals.score + points,
          combo,
          bestCombo: Math.max(totals.bestCombo, combo),
        },
        effect: isGolden ? "golden" : "fruit",
        points,
      };
    }
  }
}

/** Adds the items due in this step to the falling ones. */
function spawnDue(
  state: CatchState,
  dtMs: number,
  rng: Rng,
  config: CatchConfig,
): Pick<CatchState, "items" | "spawnInMs" | "nextId"> {
  const rush = isRush(state, config);
  const items = [...state.items];
  let { nextId } = state;
  let spawnInMs = state.spawnInMs - dtMs;
  while (spawnInMs <= 0) {
    items.push(spawnItem(nextId, rng, rush));
    nextId += 1;
    spawnInMs += config.spawnEveryMs / (rush ? RUSH_FACTOR : 1);
  }
  return { items, spawnInMs, nextId };
}

/**
 * Advances the game by `dtMs`: steers the basket, then spawns, moves and
 * resolves items. Missing a fruit only breaks the combo; catching a bomb costs
 * a life. The round ends when time runs out or the lives are gone.
 *
 * @param state Current state; a finished game is returned unchanged.
 * @param dtMs Elapsed time since the previous step.
 * @param rng Injected random source for item positions and kinds.
 * @param config Speed and length of the round.
 * @param steering Direction the basket glides during this step.
 */
export function tickCatch(
  state: CatchState,
  dtMs: number,
  rng: Rng,
  config: CatchConfig,
  steering: Steering = 0,
): CatchState {
  if (state.status === "over") {
    return state;
  }
  const { basketX } = moveBasket(
    state,
    (steering * BASKET_SPEED * dtMs) / 1000,
  );
  const { items, spawnInMs, nextId } = spawnDue(state, dtMs, rng, config);

  const pace =
    (1 + config.ramp * (state.elapsedMs / config.durationMs)) *
    (state.slowMs > 0 ? SLOW_FACTOR : 1);
  const fall = (config.speed * pace * dtMs) / 1000;
  const pull = state.magnetMs > 0 ? (MAGNET_PULL * dtMs) / 1000 : 0;

  let totals: Totals = {
    score: state.score,
    lives: state.lives,
    combo: state.combo,
    bestCombo: state.bestCombo,
    magnetMs: Math.max(0, state.magnetMs - dtMs),
    slowMs: Math.max(0, state.slowMs - dtMs),
  };
  const effects = state.effects
    .map((effect) => ({ ...effect, ageMs: effect.ageMs + dtMs }))
    .filter((effect) => effect.ageMs < EFFECT_MS);
  const falling: FallingItem[] = [];
  for (const item of items) {
    const x =
      pull > 0 && isFruit(item.kind) ? approach(item.x, basketX, pull) : item.x;
    const y = item.y + fall;
    if (isCaught({ ...item, x }, y, basketX)) {
      const caught = catchItem(totals, item.kind);
      totals = caught.totals;
      effects.push({
        id: item.id,
        kind: caught.effect,
        x,
        y: BASKET_Y,
        points: caught.points,
        ageMs: 0,
      });
    } else if (y < GROUND_Y) {
      falling.push({ ...item, x, y });
    } else if (isFruit(item.kind)) {
      totals = { ...totals, combo: 0 };
      effects.push({
        id: item.id,
        kind: "splat",
        x,
        y: GROUND_Y,
        points: 0,
        ageMs: 0,
      });
    }
  }

  const elapsedMs = state.elapsedMs + dtMs;
  const over = totals.lives <= 0 || elapsedMs >= config.durationMs;
  return {
    ...totals,
    lives: Math.max(0, totals.lives),
    status: over ? "over" : "playing",
    basketX,
    items: falling,
    effects,
    elapsedMs,
    spawnInMs,
    nextId,
  };
}
