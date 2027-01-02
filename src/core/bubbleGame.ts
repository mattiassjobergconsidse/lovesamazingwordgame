import type { Rng } from "./shuffle";

/** Width and height of the field in units. */
export const BUBBLE_FIELD = 100;
export const BUBBLE_HEIGHT = 130;
/** Bubbles in a full row; every other row is half a bubble in and has one less. */
const COLUMNS = 9;
export const BUBBLE_RADIUS = BUBBLE_FIELD / (COLUMNS * 2);
/** Distance between rows that lie in each other's gaps. */
const ROW_HEIGHT = BUBBLE_RADIUS * Math.sqrt(3);
/** Where bubbles are shot from. */
export const SHOOTER = { x: BUBBLE_FIELD / 2, y: 119 } as const;
/** A bubble in this row or lower has come too far down. */
export const DANGER_ROW = 10;
/** Height of the line that no bubble may cross. */
export const DANGER_Y = BUBBLE_RADIUS + (DANGER_ROW - 0.5) * ROW_HEIGHT;
/** Rows that burst when the line is crossed, so the game can go on. */
const RELIEF_ROWS = 4;

/** Bubbles to shoot at the start, which keeps a game at about two minutes. */
export const START_SHOTS = 30;
/** Extra bubbles for an emptied board. */
export const EXTRA_SHOTS = 18;
/** When only this many bubbles are left they fall down, so nobody has to hunt the last one. */
const LEFTOVERS = 3;

/** Pops in a row that earn a rainbow bubble. */
export const RAINBOW_STREAK = 3;
/** Same-coloured bubbles that have to touch to pop. */
const GROUP_SIZE = 3;

const POP_POINTS = 10;
const DROP_POINTS = 20;
const STREAK_POINTS = 10;
const BOARD_POINTS = 200;

/** Distance the shot moves between two checks, short enough not to pass through a bubble. */
const CHECK_STEP = 1.5;
/** Centres closer than this touch; a little less than two radii lets shots slip through gaps. */
const TOUCH_DISTANCE = BUBBLE_RADIUS * 1.75;
/** How far from straight up the cannon turns, in radians. */
export const MAX_ANGLE = 1.35;
/** How long an effect stays; it covers the longest effect animation. */
const EFFECT_MS = 800;

/** Pace of a game. */
export interface BubbleConfig {
  /** Units per second of a shot. */
  readonly shotSpeed: number;
}

/** The pace for most players. */
export const NORMAL_BUBBLE: BubbleConfig = { shotSpeed: 190 };

/** Slower shots for `prefers-reduced-motion`. */
export const GENTLE_BUBBLE: BubbleConfig = { shotSpeed: 110 };

/** Colours are numbers, so the look is up to the UI. */
export type BubbleColour = 0 | 1 | 2 | 3 | 4;

/** A bubble to shoot; a rainbow pops with whatever colour it touches. */
export type Shot = BubbleColour | "rainbow";

const ALL_COLOURS: readonly BubbleColour[] = [0, 1, 2, 3, 4];

/** The boards of a game, each harder than the one before. */
const BOARDS: readonly { readonly colours: number; readonly rows: number }[] = [
  { colours: 3, rows: 4 },
  { colours: 4, rows: 5 },
  { colours: 5, rows: 5 },
];
/** Boards to clear to win. */
export const BUBBLE_BOARDS = BOARDS.length;

/** One bubble on the board; row 0 is at the top. */
export interface Bubble {
  readonly id: number;
  readonly colour: BubbleColour;
  readonly row: number;
  readonly column: number;
}

/** A place on the board. */
type Spot = Pick<Bubble, "row" | "column">;

/** A place in field units. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** What happened in a step. */
export type BubbleEffectKind = "pop" | "drop" | "stick" | "burst" | "clear";

/** A short-lived event to draw and to sound. */
export interface BubbleEffect extends Point {
  readonly id: number;
  readonly kind: BubbleEffectKind;
  readonly points: number;
  /** The bubbles that left the board, where they were. */
  readonly bubbles: readonly (Point & {
    readonly id: number;
    readonly colour: BubbleColour;
  })[];
  readonly ageMs: number;
}

/** The bubble on its way. */
export interface FlyingShot extends Point {
  readonly shot: Shot;
  readonly vx: number;
  readonly vy: number;
}

/** Immutable state of a Bubble Pop game. */
export interface BubbleState {
  readonly status: "playing" | "over" | "won";
  /** From 1. */
  readonly board: number;
  readonly bubbles: readonly Bubble[];
  /** Direction of the cannon in radians; 0 is straight up, positive to the right. */
  readonly angle: number;
  readonly current: Shot;
  readonly next: Shot;
  readonly flying: FlyingShot | null;
  /** Bubbles left to shoot, including the loaded one. */
  readonly shots: number;
  /** Pops in a row. */
  readonly streak: number;
  readonly bestStreak: number;
  readonly score: number;
  readonly effects: readonly BubbleEffect[];
  readonly nextId: number;
}

/** Whether a row starts half a bubble in. */
function isRowShifted(row: number): boolean {
  return row % 2 === 1;
}

function columnsIn(row: number): number {
  return isRowShifted(row) ? COLUMNS - 1 : COLUMNS;
}

/** The centre of a place on the board. */
export function bubbleCentre({ row, column }: Spot): Point {
  const indent = isRowShifted(row) ? 2 : 1;
  return {
    x: BUBBLE_RADIUS * (column * 2 + indent),
    y: BUBBLE_RADIUS + row * ROW_HEIGHT,
  };
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isNeighbour(a: Spot, b: Spot): boolean {
  // Rows further apart never touch, and skipping them saves most of the work.
  return (
    Math.abs(a.row - b.row) <= 1 &&
    distance(bubbleCentre(a), bubbleCentre(b)) < BUBBLE_RADIUS * 2.1
  );
}

function pick<T>(from: readonly T[], rng: Rng, fallback: T): T {
  return from[Math.floor(rng() * from.length)] ?? fallback;
}

/** Fills the board with the given number, counted from 1. */
function createBoard(
  board: number,
  firstId: number,
  rng: Rng,
): Pick<BubbleState, "bubbles" | "nextId"> {
  const { rows, colours } = BOARDS[board - 1] ?? { rows: 0, colours: 1 };
  const bubbles = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columnsIn(row) }, (__, column) => ({
      id: firstId + row * COLUMNS + column,
      colour: pick(ALL_COLOURS.slice(0, colours), rng, 0),
      row,
      column,
    })),
  ).flat();
  return { bubbles, nextId: firstId + rows * COLUMNS };
}

/** A colour that is still on the board, so no shot is useless. */
function pickShot(bubbles: readonly Bubble[], rng: Rng): BubbleColour {
  const colours = ALL_COLOURS.filter((colour) =>
    bubbles.some((bubble) => bubble.colour === colour),
  );
  return pick(colours, rng, 0);
}

/** Starts a game with the first board. */
export function createBubbleGame(rng: Rng): BubbleState {
  const board = createBoard(1, 1, rng);
  return {
    status: "playing",
    board: 1,
    ...board,
    angle: 0,
    current: pickShot(board.bubbles, rng),
    next: pickShot(board.bubbles, rng),
    flying: null,
    shots: START_SHOTS,
    streak: 0,
    bestStreak: 0,
    score: 0,
    effects: [],
  };
}

/** Turns the cannon, as far as it goes. */
export function aimAt(state: BubbleState, angle: number): BubbleState {
  return {
    ...state,
    angle: Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle)),
  };
}

/** The angle that points the cannon at a place on the field. */
export function angleTo({ x, y }: Point): number {
  // Below the cannon there is nothing to hit, so it points to that side.
  return Math.atan2(x - SHOOTER.x, Math.max(1, SHOOTER.y - y));
}

/** Changes the loaded bubble for the next one. */
export function swapShots(state: BubbleState): BubbleState {
  return state.status === "playing" && state.flying === null
    ? { ...state, current: state.next, next: state.current }
    : state;
}

/** Shoots the loaded bubble; nothing happens while another one is on its way. */
export function shootBubble(state: BubbleState, rng: Rng): BubbleState {
  if (state.status !== "playing" || state.flying !== null) {
    return state;
  }
  return {
    ...state,
    shots: state.shots - 1,
    flying: {
      ...SHOOTER,
      shot: state.current,
      vx: Math.sin(state.angle),
      vy: -Math.cos(state.angle),
    },
    current: state.next,
    next: pickShot(state.bubbles, rng),
  };
}

/** Moves a shot and bounces it off the side walls. */
function moveShot<T extends Point & { vx: number }>(
  shot: T & { readonly vy: number },
  length: number,
): T & { readonly vy: number } {
  const x = shot.x + shot.vx * length;
  const y = shot.y + shot.vy * length;
  const min = BUBBLE_RADIUS;
  const max = BUBBLE_FIELD - BUBBLE_RADIUS;
  if (x < min) {
    return { ...shot, x: 2 * min - x, y, vx: -shot.vx };
  }
  return x > max
    ? { ...shot, x: 2 * max - x, y, vx: -shot.vx }
    : { ...shot, x, y };
}

/** Whether a shot has reached the ceiling or another bubble. */
function hasLanded(state: BubbleState, shot: Point): boolean {
  return (
    shot.y <= BUBBLE_RADIUS ||
    state.bubbles.some(
      (bubble) => distance(bubbleCentre(bubble), shot) < TOUCH_DISTANCE,
    )
  );
}

/**
 * The way a shot would take, as points for a dotted line.
 *
 * @param length Longest way to show, in units.
 * @param spacing Distance between two points.
 */
export function aimPath(
  state: BubbleState,
  length: number,
  spacing: number,
): readonly Point[] {
  const points: Point[] = [];
  let shot = {
    ...SHOOTER,
    vx: Math.sin(state.angle),
    vy: -Math.cos(state.angle),
  } as { x: number; y: number; vx: number; vy: number };
  for (let way = spacing; way <= length; way += spacing) {
    shot = moveShot(shot, spacing);
    if (hasLanded(state, shot)) {
      break;
    }
    points.push({ x: shot.x, y: shot.y });
  }
  return points;
}

/** The free place closest to where the shot has stopped. */
function findSpot(state: BubbleState, shot: Point): Spot {
  const isFree = (spot: Spot) =>
    !state.bubbles.some(
      ({ row, column }) => row === spot.row && column === spot.column,
    );
  const nearRow = Math.max(
    0,
    Math.round((shot.y - BUBBLE_RADIUS) / ROW_HEIGHT),
  );
  const spots = [nearRow - 1, nearRow, nearRow + 1]
    .filter((row) => row >= 0)
    .flatMap((row) =>
      Array.from({ length: columnsIn(row) }, (_, column) => ({
        row,
        column,
      })),
    )
    .filter(isFree)
    // It has to hold on to the ceiling or to another bubble.
    .filter(
      (spot) =>
        spot.row === 0 ||
        state.bubbles.some((bubble) => isNeighbour(spot, bubble)),
    );
  const distanceTo = (spot: Spot) => distance(bubbleCentre(spot), shot);
  return spots.reduce<Spot>(
    (best, spot) => (distanceTo(spot) < distanceTo(best) ? spot : best),
    spots[0] ?? { row: nearRow, column: 0 },
  );
}

/** Every bubble that can be reached from `start` over touching bubbles that pass `isPart`. */
function connectedTo(
  state: BubbleState,
  start: readonly Bubble[],
  isPart: (bubble: Bubble) => boolean,
): ReadonlySet<Bubble> {
  const found = new Set(start);
  // A set visits what is added while it is being walked through.
  for (const bubble of found) {
    for (const other of state.bubbles) {
      if (!found.has(other) && isPart(other) && isNeighbour(bubble, other)) {
        found.add(other);
      }
    }
  }
  return found;
}

/** The colour that makes a rainbow bubble pop the most. */
function bestRainbowColour(state: BubbleState, landed: Bubble): BubbleColour {
  const sizeFor = (colour: BubbleColour) =>
    connectedTo(state, [landed], (other) => other.colour === colour).size;
  return ALL_COLOURS.reduce((best, colour) =>
    sizeFor(colour) > sizeFor(best) ? colour : best,
  );
}

function addEffect(
  state: BubbleState,
  kind: BubbleEffectKind,
  at: Point,
  bubbles: readonly Bubble[] = [],
  points = 0,
): BubbleState {
  return {
    ...state,
    score: state.score + points,
    effects: [
      ...state.effects,
      {
        id: state.nextId,
        kind,
        x: at.x,
        y: at.y,
        points,
        bubbles: bubbles.map((bubble) => ({
          ...bubbleCentre(bubble),
          id: bubble.id,
          colour: bubble.colour,
        })),
        ageMs: 0,
      },
    ],
    nextId: state.nextId + 1,
  };
}

/** Takes the group off the board, together with everything that only hung on it. */
function popGroup(
  state: BubbleState,
  group: ReadonlySet<Bubble>,
  at: Point,
): BubbleState {
  const left = state.bubbles.filter((bubble) => !group.has(bubble));
  const remaining = { ...state, bubbles: left };
  const hanging = connectedTo(
    remaining,
    left.filter(({ row }) => row === 0),
    () => true,
  );
  const dropped = left.filter((bubble) => !hanging.has(bubble));
  const streak = state.streak + 1;
  const popped = addEffect(
    {
      ...remaining,
      bubbles: left.filter((bubble) => hanging.has(bubble)),
      streak,
      bestStreak: Math.max(state.bestStreak, streak),
      current: streak % RAINBOW_STREAK === 0 ? "rainbow" : state.current,
    },
    "pop",
    at,
    [...group],
    group.size * POP_POINTS + (streak - 1) * STREAK_POINTS,
  );
  return dropped.length === 0
    ? popped
    : addEffect(popped, "drop", at, dropped, dropped.length * DROP_POINTS);
}

/** When the bubbles cross the line, the lowest rows burst to make room again. */
function checkDanger(state: BubbleState): BubbleState {
  const lowest = Math.max(...state.bubbles.map(({ row }) => row));
  if (lowest < DANGER_ROW) {
    return state;
  }
  const isBursting = ({ row }: Bubble) => row > lowest - RELIEF_ROWS;
  return addEffect(
    {
      ...state,
      bubbles: state.bubbles.filter((bubble) => !isBursting(bubble)),
    },
    "burst",
    { x: BUBBLE_FIELD / 2, y: DANGER_Y },
    state.bubbles.filter(isBursting),
  );
}

/** An emptied board gives a bonus and brings the next one, or wins the game. */
function finishBoard(state: BubbleState, rng: Rng): BubbleState {
  const cleared = addEffect(
    { ...state, bubbles: [], shots: state.shots + EXTRA_SHOTS },
    "clear",
    { x: BUBBLE_FIELD / 2, y: BUBBLE_HEIGHT / 3 },
    state.bubbles,
    BOARD_POINTS * state.board,
  );
  if (state.board >= BUBBLE_BOARDS) {
    return { ...cleared, status: "won" };
  }
  const board = createBoard(state.board + 1, cleared.nextId, rng);
  return {
    ...cleared,
    ...board,
    board: state.board + 1,
    current: pickShot(board.bubbles, rng),
    next: pickShot(board.bubbles, rng),
  };
}

/** Loaded colours that have left the board are replaced, so no shot is useless. */
function refreshShots(state: BubbleState, rng: Rng): BubbleState {
  const isUseful = (shot: Shot) =>
    shot === "rainbow" || state.bubbles.some(({ colour }) => colour === shot);
  return {
    ...state,
    current: isUseful(state.current)
      ? state.current
      : pickShot(state.bubbles, rng),
    next: isUseful(state.next) ? state.next : pickShot(state.bubbles, rng),
  };
}

/** The game ends when the last bubble has landed without emptying the board. */
function checkShots(state: BubbleState): BubbleState {
  return state.shots === 0 ? { ...state, status: "over" } : state;
}

/** Puts a shot that has stopped on the board and works out what happens. */
function landShot(
  state: BubbleState,
  flying: FlyingShot,
  rng: Rng,
): BubbleState {
  const spot = findSpot(state, flying);
  const at = bubbleCentre(spot);
  const { shot } = flying;
  const draft: Bubble = {
    ...spot,
    id: state.nextId,
    colour: shot === "rainbow" ? 0 : shot,
  };
  const landed =
    shot === "rainbow"
      ? { ...draft, colour: bestRainbowColour(state, draft) }
      : draft;
  const board: BubbleState = {
    ...state,
    flying: null,
    bubbles: [...state.bubbles, landed],
    nextId: state.nextId + 1,
  };
  const group = connectedTo(
    board,
    [landed],
    ({ colour }) => colour === landed.colour,
  );
  if (group.size >= GROUP_SIZE) {
    const popped = popGroup(board, group, at);
    return popped.bubbles.length <= LEFTOVERS
      ? finishBoard(popped, rng)
      : checkShots(refreshShots(popped, rng));
  }
  const stuck = addEffect({ ...board, streak: 0 }, "stick", at);
  return checkShots(refreshShots(checkDanger(stuck), rng));
}

/**
 * Lets time pass: ages the effects and moves the shot until it hits something.
 *
 * @param dtMs Time since the previous call.
 */
export function tickBubble(
  state: BubbleState,
  dtMs: number,
  rng: Rng,
  config: BubbleConfig,
): BubbleState {
  const aged: BubbleState = {
    ...state,
    effects: state.effects
      .map((effect) => ({ ...effect, ageMs: effect.ageMs + dtMs }))
      .filter((effect) => effect.ageMs < EFFECT_MS),
  };
  if (state.flying === null) {
    return aged;
  }
  let flying = state.flying;
  const length = (config.shotSpeed * dtMs) / 1000;
  const steps = Math.ceil(length / CHECK_STEP);
  for (let step = 0; step < steps; step += 1) {
    flying = moveShot(flying, length / steps);
    if (hasLanded(aged, flying)) {
      return landShot(aged, flying, rng);
    }
  }
  return { ...aged, flying };
}

/** Boards the player has emptied. */
export function boardsCleared(state: BubbleState): number {
  return state.status === "won" ? BUBBLE_BOARDS : state.board - 1;
}
