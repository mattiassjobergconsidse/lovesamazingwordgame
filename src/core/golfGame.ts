import {
  GOLF_HEIGHT,
  GOLF_HOLES,
  GOLF_WIDTH,
  type GolfBox,
  type GolfDisc,
  type GolfHole,
  type GolfMill,
  type GolfMover,
  type GolfPoint,
} from "./golfCourse";

export const BALL_RADIUS = 2.4;
export const CUP_RADIUS = 4;
/** Half the thickness of a windmill blade. */
export const BLADE_RADIUS = 1.6;
/** After this many strokes the player moves on to the next hole. */
export const MAX_STROKES = 7;

/** Speed of the hardest stroke, in units per second. */
const MAX_SPEED = 165;
const MIN_SPEED = 18;
/** Rolling slows down by a fixed amount and by a share of the speed. */
const FRICTION = 26;
const DRAG = 0.55;
/** Sand brakes this many times harder. */
const SAND_FACTOR = 6;
/** Slower than this counts as lying still. */
const STOP_SPEED = 3;
/** Share of the speed that is left after hitting something. */
const WALL_BOUNCE = 0.78;
/** Bumpers give this speed back at least. */
const BUMPER_SPEED = 75;
/** The cup catches a ball that is not faster than this. */
const CATCH_SPEED = 95;
/** Close to the cup the ground slopes towards it. */
const SLOPE_RADIUS = 9;
const SLOPE_PULL = 70;
/** Longest distance between two checks, so the ball cannot jump through a wall. */
const CHECK_STEP = 0.8;
/** How long the cup, or a splash, is shown before the game goes on. */
const PAUSE_MS = 1500;
/** Longest roll, so a ball caught between two bumpers does not go on for ever. */
const MAX_ROLL_MS = 9000;
/** How long an effect stays; it covers the longest effect animation. */
const EFFECT_MS = 900;
/** Bounces closer together than this make no new sound. */
const QUIET_MS = 90;

const HOLE_IN_ONE_POINTS = 300;
const STROKE_COST = 50;
const LEAST_POINTS = 50;

/** Pace of a game. */
export interface GolfConfig {
  /** Share of normal speed at which the windmill and the blocks move. */
  readonly machineSpeed: number;
}

/** The pace for most players. */
export const NORMAL_GOLF: GolfConfig = { machineSpeed: 1 };

/** Slow machines for `prefers-reduced-motion`. */
export const GENTLE_GOLF: GolfConfig = { machineSpeed: 0.4 };

/** What happened in a step. */
export type GolfEffectKind =
  "hit" | "wall" | "bumper" | "splash" | "cup" | "moveOn";

/** A short-lived event to draw and to sound. */
export interface GolfEffect extends GolfPoint {
  readonly id: number;
  readonly kind: GolfEffectKind;
  readonly points: number;
  readonly ageMs: number;
}

/** Immutable state of a Mini Golf game. */
export interface GolfState {
  /** "pausing": the ball is in the cup or in the water, and the game goes on by itself. */
  readonly status: "aiming" | "rolling" | "pausing" | "over";
  /** From 1. */
  readonly number: number;
  readonly ball: GolfPoint;
  readonly velocity: GolfPoint;
  /** Where the latest stroke started; the ball comes back here from the water. */
  readonly lie: GolfPoint;
  readonly strokes: number;
  /** Strokes of each finished hole. */
  readonly card: readonly number[];
  readonly score: number;
  /** Time on this hole, which moves the machines. */
  readonly machineMs: number;
  /** Time since the latest stroke, or since the pause began. */
  readonly phaseMs: number;
  readonly effects: readonly GolfEffect[];
  readonly nextEffectId: number;
}

const ZERO: GolfPoint = { x: 0, y: 0 };

/** The hole being played. */
export function holeOf({ number }: Pick<GolfState, "number">): GolfHole {
  const hole = GOLF_HOLES[number - 1] ?? GOLF_HOLES[0];
  if (hole === undefined) {
    throw new Error("the course has no holes");
  }
  return hole;
}

function startHole(
  number: number,
): Pick<
  GolfState,
  | "status"
  | "number"
  | "ball"
  | "velocity"
  | "lie"
  | "strokes"
  | "machineMs"
  | "phaseMs"
> {
  const { tee } = holeOf({ number });
  return {
    status: "aiming",
    number,
    ball: tee,
    velocity: ZERO,
    lie: tee,
    strokes: 0,
    machineMs: 0,
    phaseMs: 0,
  };
}

/** Starts a game at the first tee. */
export function createGolfGame(): GolfState {
  return { ...startHole(1), card: [], score: 0, effects: [], nextEffectId: 1 };
}

function addEffect(
  state: GolfState,
  kind: GolfEffectKind,
  at: GolfPoint,
  points = 0,
): GolfState {
  return {
    ...state,
    score: state.score + points,
    effects: [
      ...state.effects,
      { id: state.nextEffectId, kind, x: at.x, y: at.y, points, ageMs: 0 },
    ],
    nextEffectId: state.nextEffectId + 1,
  };
}

/**
 * Hits the ball.
 *
 * @param angle Direction in radians; 0 is straight up, positive to the right.
 * @param power From 0 to 1.
 */
export function hitBall(
  state: GolfState,
  angle: number,
  power: number,
): GolfState {
  if (state.status !== "aiming") {
    return state;
  }
  const share = Math.min(1, Math.max(0, power));
  const speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * share;
  return addEffect(
    {
      ...state,
      status: "rolling",
      velocity: { x: Math.sin(angle) * speed, y: -Math.cos(angle) * speed },
      lie: state.ball,
      strokes: state.strokes + 1,
      phaseMs: 0,
    },
    "hit",
    state.ball,
  );
}

/** Where a moving block is at a point in time. */
export function moverBox(mover: GolfMover, machineMs: number): GolfBox {
  // A cosine slows the block down at both ends, so it never jerks.
  const share = (1 - Math.cos((2 * Math.PI * machineMs) / mover.periodMs)) / 2;
  return {
    x: mover.x + mover.distance * share,
    y: mover.y,
    width: mover.width,
    height: mover.height,
  };
}

/** The tips of the four blades of a windmill at a point in time. */
export function millTips(mill: GolfMill, machineMs: number): GolfPoint[] {
  const turn = (2 * Math.PI * machineMs) / mill.periodMs;
  return [0, 1, 2, 3].map((blade) => {
    const angle = turn + (blade * Math.PI) / 2;
    return {
      x: mill.x + Math.cos(angle) * mill.blade,
      y: mill.y + Math.sin(angle) * mill.blade,
    };
  });
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function distance(a: GolfPoint, b: GolfPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The point of a box that is closest to `to`. */
function closestOnBox(box: GolfBox, to: GolfPoint): GolfPoint {
  return {
    x: clamp(to.x, box.x, box.x + box.width),
    y: clamp(to.y, box.y, box.y + box.height),
  };
}

/** The point of a line that is closest to `to`. */
function closestOnLine(a: GolfPoint, b: GolfPoint, to: GolfPoint): GolfPoint {
  const along = { x: b.x - a.x, y: b.y - a.y };
  const length = along.x ** 2 + along.y ** 2;
  const share = clamp(
    ((to.x - a.x) * along.x + (to.y - a.y) * along.y) / length,
    0,
    1,
  );
  return { x: a.x + along.x * share, y: a.y + along.y * share };
}

/** Something round the ball can touch: everything is reduced to its closest point. */
interface Contact extends GolfDisc {
  readonly kind: "wall" | "bumper";
}

/** The closest point of everything solid on the hole. */
function contactsNear(
  hole: GolfHole,
  ball: GolfPoint,
  machineMs: number,
): Contact[] {
  const boxes = [
    ...hole.walls,
    ...hole.movers.map((mover) => moverBox(mover, machineMs)),
  ];
  return [
    ...boxes.map((box): Contact => ({
      ...closestOnBox(box, ball),
      r: 0,
      kind: "wall",
    })),
    ...hole.mills.flatMap((mill) =>
      millTips(mill, machineMs).map((tip): Contact => ({
        ...closestOnLine(mill, tip, ball),
        r: BLADE_RADIUS,
        kind: "wall",
      })),
    ),
    ...hole.bumpers.map((bumper): Contact => ({ ...bumper, kind: "bumper" })),
  ];
}

interface Motion {
  readonly ball: GolfPoint;
  readonly velocity: GolfPoint;
  /** What was hit on the way, if anything. */
  readonly hit: Contact["kind"] | null;
}

/** Pushes the ball out of a contact and turns its speed around. */
function bounceOff(motion: Motion, contact: Contact): Motion {
  const { ball, velocity } = motion;
  const gap = distance(ball, contact);
  const reach = contact.r + BALL_RADIUS;
  if (gap >= reach) {
    return motion;
  }
  // A moving block can end up right on top of the ball; then it goes back the way it came.
  const normal =
    gap > 0.001
      ? { x: (ball.x - contact.x) / gap, y: (ball.y - contact.y) / gap }
      : { x: 0, y: velocity.y > 0 ? -1 : 1 };
  const pushed = {
    x: contact.x + normal.x * reach,
    y: contact.y + normal.y * reach,
  };
  const approach = velocity.x * normal.x + velocity.y * normal.y;
  if (approach >= 0) {
    return { ...motion, ball: pushed };
  }
  const isBumper = contact.kind === "bumper";
  const away = isBumper
    ? Math.max(BUMPER_SPEED, -approach)
    : -approach * WALL_BOUNCE;
  return {
    ball: pushed,
    velocity: {
      x: velocity.x + normal.x * (away - approach),
      y: velocity.y + normal.y * (away - approach),
    },
    hit: contact.kind,
  };
}

/** Keeps the ball inside the edges of the hole. */
function bounceOffEdges({ ball, velocity, hit }: Motion): Motion {
  const x = clamp(ball.x, BALL_RADIUS, GOLF_WIDTH - BALL_RADIUS);
  const y = clamp(ball.y, BALL_RADIUS, GOLF_HEIGHT - BALL_RADIUS);
  const isOutX = x !== ball.x;
  const isOutY = y !== ball.y;
  return {
    ball: { x, y },
    velocity: {
      x: isOutX ? -velocity.x * WALL_BOUNCE : velocity.x,
      y: isOutY ? -velocity.y * WALL_BOUNCE : velocity.y,
    },
    hit: isOutX || isOutY ? "wall" : hit,
  };
}

function isInside(discs: readonly GolfDisc[], ball: GolfPoint): boolean {
  return discs.some((disc) => distance(disc, ball) < disc.r);
}

/** Speed after rolling for a moment: pushes and slopes first, then friction. */
function rollSpeed(
  hole: GolfHole,
  ball: GolfPoint,
  velocity: GolfPoint,
  seconds: number,
): GolfPoint {
  const boost = hole.boosts.find(
    (strip) => distance(closestOnBox(strip, ball), ball) === 0,
  );
  const toCup = distance(hole.cup, ball);
  const slope = toCup < SLOPE_RADIUS && toCup > 0.1 ? SLOPE_PULL / toCup : 0;
  const pushed = {
    x:
      velocity.x +
      ((boost?.push.x ?? 0) + (hole.cup.x - ball.x) * slope) * seconds,
    y:
      velocity.y +
      ((boost?.push.y ?? 0) + (hole.cup.y - ball.y) * slope) * seconds,
  };
  const speed = Math.hypot(pushed.x, pushed.y);
  const factor = isInside(hole.sand, ball) ? SAND_FACTOR : 1;
  const braking = (FRICTION + DRAG * speed) * factor * seconds;
  const left = speed === 0 ? 0 : Math.max(0, speed - braking) / speed;
  return { x: pushed.x * left, y: pushed.y * left };
}

/** Points for a hole; fewer strokes are worth more. */
export function holePoints(strokes: number): number {
  return Math.max(
    LEAST_POINTS,
    HOLE_IN_ONE_POINTS - (strokes - 1) * STROKE_COST,
  );
}

/** Ends the hole, either in the cup or because there are no strokes left. */
function finishHole(state: GolfState, kind: "cup" | "moveOn"): GolfState {
  const isIn = kind === "cup";
  const { cup } = holeOf(state);
  return addEffect(
    {
      ...state,
      status: "pausing",
      velocity: ZERO,
      ball: isIn ? cup : state.ball,
      card: [...state.card, state.strokes],
      phaseMs: 0,
    },
    kind,
    isIn ? cup : state.ball,
    isIn ? holePoints(state.strokes) : 0,
  );
}

/** The ball lies still: aim again, or move on when the strokes are used up. */
function stopBall(state: GolfState): GolfState {
  return state.strokes >= MAX_STROKES
    ? finishHole(state, "moveOn")
    : { ...state, status: "aiming", velocity: ZERO, phaseMs: 0 };
}

/** Moves the ball for a moment that is short enough not to miss anything. */
function rollBall(state: GolfState, seconds: number): GolfState {
  const hole = holeOf(state);
  const velocity = rollSpeed(hole, state.ball, state.velocity, seconds);
  const rolled: Motion = {
    ball: {
      x: state.ball.x + velocity.x * seconds,
      y: state.ball.y + velocity.y * seconds,
    },
    velocity,
    hit: null,
  };
  const { hit, ...motion } = bounceOffEdges(
    contactsNear(hole, rolled.ball, state.machineMs).reduce(bounceOff, rolled),
  );
  const isQuiet = state.effects.some(
    ({ kind, ageMs }) => kind === hit && ageMs < QUIET_MS,
  );
  const moved: GolfState = { ...state, ...motion };
  const next =
    hit === null || isQuiet ? moved : addEffect(moved, hit, motion.ball);
  const speed = Math.hypot(motion.velocity.x, motion.velocity.y);
  if (distance(hole.cup, motion.ball) < CUP_RADIUS && speed < CATCH_SPEED) {
    return finishHole(next, "cup");
  }
  if (isInside(hole.water, motion.ball)) {
    return addEffect(
      { ...next, status: "pausing", velocity: ZERO, phaseMs: 0 },
      "splash",
      motion.ball,
    );
  }
  const isPushed = hole.boosts.some(
    (strip) => distance(closestOnBox(strip, motion.ball), motion.ball) === 0,
  );
  return (speed < STOP_SPEED && !isPushed) || state.phaseMs > MAX_ROLL_MS
    ? stopBall(next)
    : next;
}

/** Goes on after a pause: to the next hole, back from the water, or to the end. */
function endPause(state: GolfState): GolfState {
  const isFinished = state.card.length >= state.number;
  if (!isFinished) {
    return stopBall({ ...state, ball: state.lie });
  }
  return state.number >= GOLF_HOLES.length
    ? { ...state, status: "over" }
    : { ...state, ...startHole(state.number + 1) };
}

/**
 * Lets time pass: turns the machines, rolls the ball and ends the pauses.
 *
 * @param dtMs Time since the previous call.
 */
export function tickGolf(
  state: GolfState,
  dtMs: number,
  config: GolfConfig,
): GolfState {
  const aged: GolfState = {
    ...state,
    effects: state.effects
      .map((effect) => ({ ...effect, ageMs: effect.ageMs + dtMs }))
      .filter((effect) => effect.ageMs < EFFECT_MS),
    machineMs: state.machineMs + dtMs * config.machineSpeed,
    phaseMs: state.phaseMs + dtMs,
  };
  if (state.status === "pausing") {
    return aged.phaseMs >= PAUSE_MS ? endPause(aged) : aged;
  }
  if (state.status !== "rolling") {
    return aged;
  }
  const speed = Math.hypot(state.velocity.x, state.velocity.y);
  const steps = Math.max(4, Math.ceil((speed * dtMs) / 1000 / CHECK_STEP));
  let next = aged;
  for (let step = 0; step < steps && next.status === "rolling"; step += 1) {
    next = rollBall(next, dtMs / 1000 / steps);
  }
  return next;
}

/** The strokes a good player needs for the whole course. */
export const COURSE_PAR = GOLF_HOLES.reduce((sum, { par }) => sum + par, 0);

/** Strokes of all finished holes. */
export function totalStrokes({ card }: Pick<GolfState, "card">): number {
  return card.reduce((sum, strokes) => sum + strokes, 0);
}
