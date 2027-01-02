import type { Rng } from "./shuffle";

/** Cells along each side of the square field. */
export const DRAGON_GRID = 12;
/** Crashes a player can make; the last one ends the game. */
export const DRAGON_HEARTS = 3;
/** Eating this many treats wins, which keeps a game at about two minutes. */
export const DRAGON_GOAL = 30;
/** Every this many treats the dragon gets faster and a rock appears. */
export const TREATS_PER_LEVEL = 5;

const START_LENGTH = 3;
/** Turns remembered ahead, so a quick "up, left" works within one step. */
const MAX_QUEUED_TURNS = 2;
/** Rocks keep this distance from the head, so none appears right in front of it. */
const ROCK_DISTANCE = 4;
const TREAT_POINTS = 10;
const STAR_POINTS = 50;
/** A star appears with every this many treats and leaves after a while. */
const TREATS_PER_STAR = 4;
const STAR_MS = 7000;
/** How long an effect stays; it covers the longest effect animation. */
const EFFECT_MS = 900;

/** Pace of a game. */
export interface DragonConfig {
  /** Time per step on the first level. */
  readonly firstStepMs: number;
  readonly fasterPerLevelMs: number;
  readonly fastestStepMs: number;
}

/** The pace for most players. */
export const NORMAL_DRAGON: DragonConfig = {
  firstStepMs: 240,
  fasterPerLevelMs: 18,
  fastestStepMs: 150,
};

/** A constant, slow pace for `prefers-reduced-motion`. */
export const GENTLE_DRAGON: DragonConfig = {
  firstStepMs: 340,
  fasterPerLevelMs: 0,
  fastestStepMs: 340,
};

/** Where the dragon can fly. */
export type Direction = "up" | "down" | "left" | "right";

/** One cell of the field, counted from the top left. */
export interface Cell {
  readonly x: number;
  readonly y: number;
}

/** What happened in a step. */
export type DragonEffectKind = "chomp" | "star" | "crash" | "level";

/** A short-lived event to draw and to sound. */
export interface DragonEffect {
  readonly id: number;
  readonly kind: DragonEffectKind;
  readonly cell: Cell;
  readonly points: number;
  readonly ageMs: number;
}

/** Immutable state of a Hungry Dragon game. */
export interface DragonState {
  /** "waiting": the dragon hovers until the player picks a direction. */
  readonly status: "waiting" | "playing" | "over" | "won";
  /** From the head to the tip of the tail. */
  readonly body: readonly Cell[];
  /** The body one step earlier, so the UI can glide between the two. */
  readonly previousBody: readonly Cell[];
  readonly direction: Direction;
  /** Turns still to make, one per step. */
  readonly turns: readonly Direction[];
  /** Time since the latest step. */
  readonly stepMs: number;
  /** `null` only when the field has no free cell left. */
  readonly treat: Cell | null;
  readonly star: (Cell & { readonly msLeft: number }) | null;
  readonly rocks: readonly Cell[];
  readonly eaten: number;
  readonly hearts: number;
  readonly score: number;
  readonly effects: readonly DragonEffect[];
  readonly nextEffectId: number;
}

const OFFSETS: Readonly<Record<Direction, Cell>> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITES: Readonly<Record<Direction, Direction>> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

/** Whether two cells are the same. */
export function isSameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

function includesCell(cells: readonly Cell[], cell: Cell): boolean {
  return cells.some((other) => isSameCell(other, cell));
}

/** The neighbouring cell; the field wraps around, so every cell has one. */
function neighbour(cell: Cell, direction: Direction): Cell {
  const offset = OFFSETS[direction];
  return {
    x: (cell.x + offset.x + DRAGON_GRID) % DRAGON_GRID,
    y: (cell.y + offset.y + DRAGON_GRID) % DRAGON_GRID,
  };
}

/** Steps between two cells along one axis of the wrapping field. */
function axisDistance(a: number, b: number): number {
  const distance = Math.abs(a - b);
  return Math.min(distance, DRAGON_GRID - distance);
}

/**
 * Picks a random free cell.
 *
 * @param taken Cells that cannot be used.
 * @param isAllowed Extra condition for a cell.
 * @returns The cell, or `null` when none is free.
 */
function pickFreeCell(
  taken: readonly Cell[],
  rng: Rng,
  isAllowed: (cell: Cell) => boolean = () => true,
): Cell | null {
  const free: Cell[] = [];
  for (let y = 0; y < DRAGON_GRID; y += 1) {
    for (let x = 0; x < DRAGON_GRID; x += 1) {
      const cell = { x, y };
      if (!includesCell(taken, cell) && isAllowed(cell)) {
        free.push(cell);
      }
    }
  }
  return free[Math.floor(rng() * free.length)] ?? null;
}

/** A dragon in the middle of the field, looking right. */
function centredBody(length: number): Cell[] {
  const middle = Math.floor(DRAGON_GRID / 2);
  return Array.from({ length }, (_, index) => ({
    x: middle - index,
    y: middle,
  }));
}

/** Starts a game; the dragon hovers until the first direction is picked. */
export function createDragonGame(rng: Rng): DragonState {
  const body = centredBody(START_LENGTH);
  return {
    status: "waiting",
    body,
    previousBody: body,
    direction: "right",
    turns: [],
    stepMs: 0,
    treat: pickFreeCell(body, rng),
    star: null,
    rocks: [],
    eaten: 0,
    hearts: DRAGON_HEARTS,
    score: 0,
    effects: [],
    nextEffectId: 1,
  };
}

/** The level, from 1; it follows from the number of treats eaten. */
export function dragonLevel(eaten: number): number {
  return Math.floor(eaten / TREATS_PER_LEVEL) + 1;
}

/** Time one step takes. */
export function dragonStepMs(eaten: number, config: DragonConfig): number {
  return Math.max(
    config.fastestStepMs,
    config.firstStepMs - (dragonLevel(eaten) - 1) * config.fasterPerLevelMs,
  );
}

/**
 * Turns the dragon, and sets it off while it is waiting. Turning straight back
 * is ignored, because the dragon would bite its own neck.
 */
export function steerDragon(
  state: DragonState,
  direction: Direction,
): DragonState {
  if (state.status === "waiting") {
    return OPPOSITES[direction] === state.direction
      ? state
      : { ...state, status: "playing", direction, turns: [], stepMs: 0 };
  }
  const last = state.turns.at(-1) ?? state.direction;
  if (
    state.status !== "playing" ||
    direction === last ||
    direction === OPPOSITES[last] ||
    state.turns.length >= MAX_QUEUED_TURNS
  ) {
    return state;
  }
  return { ...state, turns: [...state.turns, direction] };
}

function addEffect(
  state: DragonState,
  kind: DragonEffectKind,
  cell: Cell,
  points: number,
): DragonState {
  return {
    ...state,
    score: state.score + points,
    effects: [
      ...state.effects,
      { id: state.nextEffectId, kind, cell, points, ageMs: 0 },
    ],
    nextEffectId: state.nextEffectId + 1,
  };
}

/**
 * A crash costs a heart. The dragon starts again from the middle with half its
 * tail, on a field where the rocks leave room for it.
 */
function crash(state: DragonState, cell: Cell, rng: Rng): DragonState {
  const next = addEffect(
    { ...state, hearts: state.hearts - 1, turns: [], stepMs: 0 },
    "crash",
    cell,
    0,
  );
  if (next.hearts === 0) {
    // The body stays where it crashed for the final picture.
    return { ...next, status: "over", previousBody: state.body };
  }
  const length = Math.min(
    Math.floor(DRAGON_GRID / 2),
    Math.max(START_LENGTH, Math.ceil(state.body.length / 2)),
  );
  // Rocks never stand in the middle row, see placeRock; a treat may.
  const body = centredBody(length);
  const restarted: DragonState = {
    ...next,
    status: "waiting",
    direction: "right",
    body,
    previousBody: body,
  };
  return restarted.treat !== null && includesCell(body, restarted.treat)
    ? { ...restarted, treat: pickFreeCell(takenCells(restarted), rng) }
    : restarted;
}

/** Everything a new treat, star or rock has to stay clear of. */
function takenCells(state: DragonState): Cell[] {
  return [
    ...state.body,
    ...state.rocks,
    ...(state.treat === null ? [] : [state.treat]),
    ...(state.star === null ? [] : [state.star]),
  ];
}

/** A rock never lands near the head, nor in the row where the dragon restarts. */
function placeRock(state: DragonState, head: Cell, rng: Rng): DragonState {
  const rock = pickFreeCell(
    takenCells(state),
    rng,
    (cell) =>
      cell.y !== Math.floor(DRAGON_GRID / 2) &&
      axisDistance(cell.x, head.x) + axisDistance(cell.y, head.y) >=
        ROCK_DISTANCE,
  );
  return rock === null ? state : { ...state, rocks: [...state.rocks, rock] };
}

/** Eats the treat: points, a new treat, sometimes a star, and a new level. */
function eatTreat(state: DragonState, head: Cell, rng: Rng): DragonState {
  const eaten = state.eaten + 1;
  let next = addEffect({ ...state, eaten }, "chomp", head, TREAT_POINTS);
  if (eaten >= DRAGON_GOAL) {
    return { ...next, status: "won", treat: null };
  }
  next = { ...next, treat: pickFreeCell(takenCells(next), rng) };
  if (eaten % TREATS_PER_STAR === 0) {
    const cell = pickFreeCell(takenCells(next), rng);
    next = {
      ...next,
      star: cell === null ? next.star : { ...cell, msLeft: STAR_MS },
    };
  }
  if (eaten % TREATS_PER_LEVEL === 0) {
    next = placeRock(addEffect(next, "level", head, 0), head, rng);
  }
  return next;
}

/** Moves the dragon one cell. */
function stepDragon(state: DragonState, rng: Rng): DragonState {
  const [direction = state.direction, ...turns] = state.turns;
  const current = state.body[0] ?? { x: 0, y: 0 };
  const head = neighbour(current, direction);
  const ateTreat = state.treat !== null && isSameCell(head, state.treat);
  // The tip moves away in the same step, unless the dragon grows.
  const tail = ateTreat ? state.body : state.body.slice(0, -1);
  if (includesCell(tail, head) || includesCell(state.rocks, head)) {
    return crash({ ...state, direction }, head, rng);
  }
  const moved: DragonState = {
    ...state,
    direction,
    turns,
    body: [head, ...tail],
    previousBody: state.body,
  };
  if (ateTreat) {
    return eatTreat(moved, head, rng);
  }
  return state.star !== null && isSameCell(head, state.star)
    ? addEffect({ ...moved, star: null }, "star", head, STAR_POINTS)
    : moved;
}

/** The star fades away when its time is up. */
function ageStar(star: DragonState["star"], dtMs: number): DragonState["star"] {
  return star === null || star.msLeft <= dtMs
    ? null
    : { ...star, msLeft: star.msLeft - dtMs };
}

/**
 * Lets time pass: ages the effects and the star, and moves the dragon when a step is due.
 *
 * @param dtMs Time since the previous call; at most one step is made.
 */
export function tickDragon(
  state: DragonState,
  dtMs: number,
  rng: Rng,
  config: DragonConfig,
): DragonState {
  const effects = state.effects
    .map((effect) => ({ ...effect, ageMs: effect.ageMs + dtMs }))
    .filter((effect) => effect.ageMs < EFFECT_MS);
  if (state.status !== "playing") {
    return { ...state, effects };
  }
  const aged: DragonState = {
    ...state,
    effects,
    star: ageStar(state.star, dtMs),
    stepMs: state.stepMs + dtMs,
  };
  const step = dragonStepMs(state.eaten, config);
  return aged.stepMs < step
    ? aged
    : stepDragon({ ...aged, stepMs: aged.stepMs - step }, rng);
}

/**
 * Where to draw one part of the dragon between two steps. A part that crosses
 * the edge is drawn twice: once leaving on one side and once entering on the other.
 *
 * @param from Cell one step earlier.
 * @param to Cell now.
 * @param progress From 0 (at `from`) to 1 (at `to`).
 */
export function glide(from: Cell, to: Cell, progress: number): readonly Cell[] {
  const direct = { x: to.x - from.x, y: to.y - from.y };
  const delta = { x: shortest(direct.x), y: shortest(direct.y) };
  const entering = {
    x: to.x - delta.x * (1 - progress),
    y: to.y - delta.y * (1 - progress),
  };
  const isWrapped = delta.x !== direct.x || delta.y !== direct.y;
  return isWrapped && progress < 1
    ? [
        entering,
        { x: from.x + delta.x * progress, y: from.y + delta.y * progress },
      ]
    : [entering];
}

/** The short way between two positions on the wrapping field. */
function shortest(distance: number): number {
  if (distance > DRAGON_GRID / 2) {
    return distance - DRAGON_GRID;
  }
  return distance < -DRAGON_GRID / 2 ? distance + DRAGON_GRID : distance;
}
