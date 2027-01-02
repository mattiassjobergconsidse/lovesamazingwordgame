import type { Rng } from "./shuffle";

/** Width of the field in units; every other size is relative to it. */
export const HOP_FIELD = 100;
/** Height of the visible part of the sky. */
export const HOP_VIEW = 120;
/** Reaching the moon at this height wins, which takes about a minute. */
export const HOP_GOAL = 2000;
/** Falls a player can make; the last one ends the game. */
export const HOP_HEARTS = 3;
/** How long the rocket carries the player. */
export const ROCKET_MS = 1700;

const GRAVITY = 150;
const JUMP_SPEED = 100;
const SPRING_SPEED = 150;
const ROCKET_SPEED = 130;
/** Fastest sideways movement. */
const RUN_SPEED = 85;
/** How quickly the player speeds up and brakes, in units per second squared. */
const RUN_POWER = 420;
/** A pointer this close to the player counts as reached. */
const POINTER_SLACK = 2;
/** Half of the width the player stands on. */
const FOOT = 4;
/** The camera keeps the player below this height of the view. */
const CAMERA_LEAD = 58;
/** This far below the view counts as fallen. */
const FALL_MARGIN = 8;
/** Where the rescue cloud appears above the bottom of the view. */
const RESCUE_HEIGHT = 22;
const RESCUE_WIDTH = 34;
/** How close the player has to come to pick something up. */
const PICK_UP_DISTANCE = 11;
const STAR_POINTS = 50;
/** How long an effect stays; it covers the longest effect animation. */
const EFFECT_MS = 700;

/** Distance between two clouds of the path, from the start to the goal. */
const FIRST_GAP = 15;
const LAST_GAP = 25;
/** How far to the side the next cloud can be. */
const MAX_SIDESTEP = 42;
const FIRST_WIDTH = 24;
const LAST_WIDTH = 16;

/** Pace of a game. */
export interface HopConfig {
  /** Share of normal speed at which everything runs. */
  readonly timeScale: number;
}

/** The pace for most players. */
export const NORMAL_HOP: HopConfig = { timeScale: 1 };

/** Everything in slow motion for `prefers-reduced-motion`. */
export const GENTLE_HOP: HopConfig = { timeScale: 0.65 };

/** Kinds of clouds: plain, drifting sideways, breaking after one jump, and with a spring. */
export type CloudKind = "cloud" | "drift" | "fragile" | "spring";

/** Something to land on; `x` is the centre and `y` the height of its top. */
export interface HopCloud {
  readonly id: number;
  readonly kind: CloudKind;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  /** Sideways speed; 0 unless it drifts. */
  readonly vx: number;
}

/** Something to pick up. */
export interface HopItem {
  readonly id: number;
  readonly kind: "star" | "rocket";
  readonly x: number;
  readonly y: number;
}

/** What happened in a step. */
export type HopEffectKind =
  "bounce" | "spring" | "break" | "star" | "rocket" | "fall";

/** A short-lived event to draw and to sound. */
export interface HopEffect {
  readonly id: number;
  readonly kind: HopEffectKind;
  readonly x: number;
  readonly y: number;
  readonly points: number;
  readonly ageMs: number;
}

/** How the player is steered: a held key, or a place to move to. */
export type HopSteering =
  | { readonly kind: "keys"; readonly direction: -1 | 0 | 1 }
  | { readonly kind: "pointer"; readonly x: number };

/** Immutable state of a Sky Hop game. Heights grow upwards. */
export interface HopState {
  readonly status: "playing" | "over" | "won";
  /** Centre of the player. */
  readonly x: number;
  /** Height of the player's feet. */
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** Height of the bottom of the view; it never goes down. */
  readonly camera: number;
  readonly clouds: readonly HopCloud[];
  readonly items: readonly HopItem[];
  /** Height up to which the sky has been filled. */
  readonly builtTo: number;
  /** Centre of the topmost cloud of the path. */
  readonly pathX: number;
  readonly rocketMs: number;
  readonly hearts: number;
  /** Greatest height reached. */
  readonly height: number;
  readonly stars: number;
  readonly effects: readonly HopEffect[];
  readonly nextId: number;
}

/** From 0 at the ground to 1 at the goal. */
function progressAt(y: number): number {
  return Math.min(1, Math.max(0, y / HOP_GOAL));
}

function between(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

/** A random centre near the previous cloud that keeps the whole cloud on the field. */
function randomX(width: number, previousX: number, rng: Rng): number {
  const min = Math.max(width / 2, previousX - MAX_SIDESTEP);
  const max = Math.min(HOP_FIELD - width / 2, previousX + MAX_SIDESTEP);
  return between(min, max, rng());
}

/** Drifting clouds and springs become common higher up. */
function pickPathKind(progress: number, rng: Rng): CloudKind {
  const roll = rng();
  if (roll < 0.1) {
    return "spring";
  }
  return roll < 0.1 + 0.35 * progress ? "drift" : "cloud";
}

/** What lies on a cloud of the path, if anything. */
function pickItem(rng: Rng): HopItem["kind"] | null {
  const roll = rng();
  if (roll < 0.04) {
    return "rocket";
  }
  return roll < 0.38 ? "star" : null;
}

/**
 * Fills the sky up to `height`. Every cloud of the path can be reached from the
 * one below; breaking clouds only come on top of that, so the way never ends.
 */
function buildSky(state: HopState, height: number, rng: Rng): HopState {
  const clouds = [...state.clouds];
  const items = [...state.items];
  let { builtTo, pathX, nextId } = state;
  while (builtTo < Math.min(height, HOP_GOAL)) {
    const progress = progressAt(builtTo);
    const y = builtTo + between(FIRST_GAP, LAST_GAP, progress);
    const width = between(FIRST_WIDTH, LAST_WIDTH, progress);
    const kind = pickPathKind(progress, rng);
    const x = randomX(width, pathX, rng);
    const vx = kind === "drift" ? between(10, 24, rng()) : 0;
    clouds.push({ id: nextId, kind, x, y, width, vx });
    const item = kind === "spring" ? null : pickItem(rng);
    if (item !== null) {
      items.push({ id: nextId + 1, kind: item, x, y: y + 12 });
    }
    if (rng() < 0.3) {
      clouds.push({
        id: nextId + 2,
        kind: "fragile",
        x: randomX(width, x, rng),
        y: y + 8,
        width,
        vx: 0,
      });
    }
    builtTo = y;
    pathX = x;
    nextId += 3;
  }
  return { ...state, clouds, items, builtTo, pathX, nextId };
}

/** Starts a game with the player jumping off the ground. */
export function createHopGame(rng: Rng): HopState {
  return buildSky(
    {
      status: "playing",
      x: HOP_FIELD / 2,
      y: 0,
      vx: 0,
      vy: JUMP_SPEED,
      camera: -20,
      clouds: [
        { id: 0, kind: "cloud", x: 50, y: 0, width: 2 * HOP_FIELD, vx: 0 },
      ],
      items: [],
      builtTo: 8,
      pathX: HOP_FIELD / 2,
      rocketMs: 0,
      hearts: HOP_HEARTS,
      height: 0,
      stars: 0,
      effects: [],
      nextId: 1,
    },
    HOP_VIEW * 1.5,
    rng,
  );
}

/** Points: the height, plus a bonus for each star. */
export function hopScore({ height, stars }: HopState): number {
  return Math.floor(height) + stars * STAR_POINTS;
}

function addEffect(
  state: HopState,
  kind: HopEffectKind,
  x: number,
  y: number,
  points = 0,
): HopState {
  return {
    ...state,
    effects: [
      ...state.effects,
      { id: state.nextId, kind, x, y, points, ageMs: 0 },
    ],
    nextId: state.nextId + 1,
  };
}

/** Brings a position back onto the field; leaving on one side enters on the other. */
function wrapX(x: number): number {
  return ((x % HOP_FIELD) + HOP_FIELD) % HOP_FIELD;
}

/** Distance sideways on the field, which is joined at its edges. */
function distanceX(a: number, b: number): number {
  const distance = Math.abs(a - b);
  return Math.min(distance, HOP_FIELD - distance);
}

/** The sideways speed the player wants to have. */
function wantedSpeed(x: number, steering: HopSteering): number {
  if (steering.kind === "keys") {
    return steering.direction * RUN_SPEED;
  }
  const distance = steering.x - x;
  if (Math.abs(distance) <= POINTER_SLACK) {
    return 0;
  }
  // Slowing down close to the pointer stops the player from shaking around it.
  return Math.max(-RUN_SPEED, Math.min(RUN_SPEED, distance * 8));
}

/** Moves the player, without looking at the clouds yet. */
function movePlayer(
  state: HopState,
  seconds: number,
  steering: HopSteering,
): HopState {
  const wanted = wantedSpeed(state.x, steering);
  const change = RUN_POWER * seconds;
  const vx = state.vx + Math.max(-change, Math.min(change, wanted - state.vx));
  const isFlying = state.rocketMs > 0;
  const vy = isFlying ? ROCKET_SPEED : state.vy - GRAVITY * seconds;
  const y = state.y + vy * seconds;
  return {
    ...state,
    vx,
    vy,
    x: wrapX(state.x + vx * seconds),
    y,
    height: Math.max(state.height, y),
    rocketMs: Math.max(0, state.rocketMs - seconds * 1000),
  };
}

/** Drifting clouds turn around at the sides. */
function driftCloud(cloud: HopCloud, seconds: number): HopCloud {
  if (cloud.vx === 0) {
    return cloud;
  }
  const min = cloud.width / 2;
  const max = HOP_FIELD - cloud.width / 2;
  const x = cloud.x + cloud.vx * seconds;
  if (x < min || x > max) {
    return { ...cloud, x: x < min ? min : max, vx: -cloud.vx };
  }
  return { ...cloud, x };
}

/** Bounces the player off a cloud it has come down on. */
function landOnCloud(state: HopState, previousY: number): HopState {
  if (state.vy >= 0) {
    return state;
  }
  const cloud = state.clouds.find(
    ({ x, y, width }) =>
      previousY >= y &&
      state.y <= y &&
      distanceX(x, state.x) <= width / 2 + FOOT,
  );
  if (cloud === undefined) {
    return state;
  }
  const isSpring = cloud.kind === "spring";
  const bounced: HopState = {
    ...state,
    y: cloud.y,
    vy: isSpring ? SPRING_SPEED : JUMP_SPEED,
  };
  if (cloud.kind === "fragile") {
    return addEffect(
      { ...bounced, clouds: state.clouds.filter((other) => other !== cloud) },
      "break",
      cloud.x,
      cloud.y,
    );
  }
  return addEffect(bounced, isSpring ? "spring" : "bounce", state.x, cloud.y);
}

/** Picks up what the player touches. */
function collectItems(state: HopState): HopState {
  const isTouched = (item: HopItem) =>
    distanceX(item.x, state.x) <= PICK_UP_DISTANCE &&
    // The middle of the player is above its feet.
    Math.abs(item.y - (state.y + 7)) <= PICK_UP_DISTANCE;
  return state.items.filter(isTouched).reduce<HopState>(
    (next, item) => {
      if (item.kind === "rocket") {
        return addEffect(
          { ...next, rocketMs: ROCKET_MS },
          "rocket",
          item.x,
          item.y,
        );
      }
      return addEffect(
        { ...next, stars: next.stars + 1 },
        "star",
        item.x,
        item.y,
        STAR_POINTS,
      );
    },
    { ...state, items: state.items.filter((item) => !isTouched(item)) },
  );
}

/** A fall costs a heart; a wide cloud then catches the player. */
function rescuePlayer(state: HopState): HopState {
  const hearts = state.hearts - 1;
  const fallen = addEffect({ ...state, hearts }, "fall", state.x, state.camera);
  if (hearts === 0) {
    return { ...fallen, status: "over" };
  }
  const y = state.camera + RESCUE_HEIGHT;
  return {
    ...fallen,
    clouds: [
      ...state.clouds,
      {
        id: fallen.nextId,
        kind: "cloud",
        x: HOP_FIELD / 2,
        y,
        width: RESCUE_WIDTH,
        vx: 0,
      },
    ],
    nextId: fallen.nextId + 1,
    x: HOP_FIELD / 2,
    y,
    vx: 0,
    vy: JUMP_SPEED,
    rocketMs: 0,
  };
}

/** Follows the player upwards, adds sky above the view and drops what is below it. */
function moveCamera(state: HopState, rng: Rng): HopState {
  const camera = Math.max(state.camera, state.y - CAMERA_LEAD);
  const isVisible = ({ y }: { readonly y: number }) =>
    y >= camera - FALL_MARGIN;
  return buildSky(
    {
      ...state,
      camera,
      clouds: state.clouds.filter(isVisible),
      items: state.items.filter(isVisible),
    },
    camera + HOP_VIEW * 1.5,
    rng,
  );
}

/**
 * Lets time pass: moves everything, and handles landings, pick-ups, falls and the goal.
 *
 * @param dtMs Time since the previous call; short steps keep landings exact.
 */
export function tickHop(
  state: HopState,
  dtMs: number,
  rng: Rng,
  config: HopConfig,
  steering: HopSteering,
): HopState {
  const effects = state.effects
    .map((effect) => ({ ...effect, ageMs: effect.ageMs + dtMs }))
    .filter((effect) => effect.ageMs < EFFECT_MS);
  if (state.status !== "playing") {
    return { ...state, effects };
  }
  const seconds = (dtMs * config.timeScale) / 1000;
  const moved = movePlayer(
    {
      ...state,
      effects,
      clouds: state.clouds.map((cloud) => driftCloud(cloud, seconds)),
    },
    seconds,
    steering,
  );
  const next = collectItems(landOnCloud(moved, state.y));
  if (next.y >= HOP_GOAL) {
    return { ...next, height: HOP_GOAL, status: "won" };
  }
  return next.y < next.camera - FALL_MARGIN
    ? rescuePlayer(next)
    : moveCamera(next, rng);
}
