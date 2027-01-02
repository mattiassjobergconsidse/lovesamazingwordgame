/** Width and height of every hole in units. */
export const GOLF_WIDTH = 100;
export const GOLF_HEIGHT = 130;

/** A place or a direction on the course; `y` grows downwards. */
export interface GolfPoint {
  readonly x: number;
  readonly y: number;
}

/** An upright box; `x` and `y` are its top left corner. */
export interface GolfBox extends GolfPoint {
  readonly width: number;
  readonly height: number;
}

/** A round thing. */
export interface GolfDisc extends GolfPoint {
  readonly r: number;
}

/** A block that moves to and fro sideways. */
export interface GolfMover extends GolfBox {
  /** How far it moves from `x`, to the right. */
  readonly distance: number;
  /** Time for the way there and back. */
  readonly periodMs: number;
}

/** A windmill with four turning blades. */
export interface GolfMill extends GolfPoint {
  readonly blade: number;
  /** Time for a full turn. */
  readonly periodMs: number;
}

/** A strip that pushes the ball. */
export interface GolfBoost extends GolfBox {
  readonly push: GolfPoint;
}

/** One hole of the course. */
export interface GolfHole {
  readonly par: number;
  readonly tee: GolfPoint;
  readonly cup: GolfPoint;
  readonly walls: readonly GolfBox[];
  readonly bumpers: readonly GolfDisc[];
  readonly sand: readonly GolfDisc[];
  readonly water: readonly GolfDisc[];
  readonly boosts: readonly GolfBoost[];
  readonly movers: readonly GolfMover[];
  readonly mills: readonly GolfMill[];
}

const PLAIN: GolfHole = {
  par: 2,
  tee: { x: 50, y: 114 },
  cup: { x: 50, y: 20 },
  walls: [],
  bumpers: [],
  sand: [],
  water: [],
  boosts: [],
  movers: [],
  mills: [],
};

/** The holes of a game, in order. */
export const GOLF_HOLES: readonly GolfHole[] = [
  // A first hole with one wall to play around or to bounce past.
  {
    ...PLAIN,
    cup: { x: 50, y: 24 },
    walls: [{ x: 36, y: 62, width: 28, height: 6 }],
    sand: [
      { x: 14, y: 40, r: 9 },
      { x: 86, y: 40, r: 9 },
    ],
  },
  // The windmill guards the straight way; a brave ball fits past its blades.
  {
    ...PLAIN,
    cup: { x: 80, y: 22 },
    walls: [
      { x: 0, y: 62, width: 24, height: 6 },
      { x: 78, y: 62, width: 22, height: 6 },
    ],
    mills: [{ x: 50, y: 65, blade: 12, periodMs: 5200 }],
    bumpers: [{ x: 24, y: 30, r: 6 }],
  },
  // A pond in the middle, and a duck that guards one of the ways around it.
  {
    ...PLAIN,
    par: 3,
    cup: { x: 50, y: 18 },
    water: [{ x: 50, y: 62, r: 20 }],
    sand: [{ x: 14, y: 30, r: 10 }],
    movers: [
      { x: 72, y: 58, width: 11, height: 8, distance: 16, periodMs: 3600 },
    ],
  },
  // Around a long wall; the arrows throw the ball through the gap.
  {
    ...PLAIN,
    par: 3,
    tee: { x: 20, y: 114 },
    cup: { x: 24, y: 24 },
    walls: [{ x: 0, y: 66, width: 62, height: 6 }],
    sand: [{ x: 84, y: 22, r: 12 }],
    boosts: [
      { x: 66, y: 62, width: 30, height: 18, push: { x: -60, y: -170 } },
    ],
  },
  // A pinball table with a gate in front of the cup.
  {
    ...PLAIN,
    par: 3,
    cup: { x: 50, y: 14 },
    bumpers: [
      { x: 30, y: 84, r: 6 },
      { x: 70, y: 84, r: 6 },
      { x: 50, y: 64, r: 7 },
      { x: 22, y: 54, r: 6 },
      { x: 78, y: 54, r: 6 },
    ],
    walls: [
      { x: 0, y: 30, width: 24, height: 5 },
      { x: 76, y: 30, width: 24, height: 5 },
    ],
    movers: [
      { x: 24, y: 30, width: 17, height: 5, distance: 35, periodMs: 3600 },
    ],
  },
];
