import { isSameCell, type Cell, type Direction } from "./dragonGame";
import type { Rng } from "./shuffle";

/** Cells along each side of the pond. */
export const ICE_GRID = 8;

/** Shortest solution of each puzzle; they get harder one by one. */
const TARGET_MOVES: readonly number[] = [2, 3, 4, 5, 6, 7];
/** Puzzles in a game. */
export const ICE_PUZZLES = TARGET_MOVES.length;
/** From this puzzle on there are holes in the ice. */
const FIRST_HOLES = 3;
const ROCKS = 11;
const HOLES = 3;
/** Ponds to try before settling for the best one so far. */
const MAX_TRIES = 400;

const PUZZLE_POINTS = 100;
/** Bonus for the shortest way, and what each extra move takes off it. */
const PERFECT_POINTS = 100;
const EXTRA_MOVE_COST = 20;
const FISH_POINTS = 50;

const OFFSETS: Readonly<Record<Direction, Cell>> = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};
const DIRECTIONS: readonly Direction[] = ["up", "right", "down", "left"];

/** One pond to cross. */
export interface IcePuzzle {
  readonly rocks: readonly Cell[];
  /** Holes in the ice; falling in means starting the puzzle over. */
  readonly holes: readonly Cell[];
  readonly start: Cell;
  readonly igloo: Cell;
  /** A bonus to slide over; `null` once it is taken. */
  readonly fish: Cell | null;
  /** Fewest moves that reach the igloo. */
  readonly best: number;
}

/** One slide across the ice. */
export interface Slide {
  /** Cells passed, without the first and with the last one. */
  readonly path: readonly Cell[];
  readonly end: "stopped" | "igloo" | "hole";
}

/** Immutable state of an Ice Slide game. */
export interface IceState {
  /**
   * "solved" and "sunk" wait for {@link continueIce}, so the UI can show the
   * slide to its end first.
   */
  readonly status: "playing" | "solved" | "sunk" | "won";
  /** From 1. */
  readonly number: number;
  readonly puzzle: IcePuzzle;
  readonly position: Cell;
  /** Moves in this puzzle, including those before starting over. */
  readonly moves: number;
  /** Whether a hint was used, which costs the bonus for the shortest way. */
  readonly isHinted: boolean;
  readonly hint: Direction | "restart" | null;
  /** Puzzles solved in the fewest possible moves. */
  readonly perfect: number;
  readonly fish: number;
  readonly score: number;
}

type Pond = Pick<IcePuzzle, "rocks" | "holes"> & {
  readonly igloo: Cell | null;
};

function hasCell(cells: readonly Cell[], cell: Cell): boolean {
  return cells.some((other) => isSameCell(other, cell));
}

function isOnIce({ x, y }: Cell): boolean {
  return x >= 0 && y >= 0 && x < ICE_GRID && y < ICE_GRID;
}

/** Slides until a rock, the edge, a hole or the igloo ends it. */
export function slideFrom(pond: Pond, from: Cell, direction: Direction): Slide {
  const offset = OFFSETS[direction];
  const path: Cell[] = [];
  let current = from;
  for (;;) {
    const next = { x: current.x + offset.x, y: current.y + offset.y };
    if (!isOnIce(next) || hasCell(pond.rocks, next)) {
      return { path, end: "stopped" };
    }
    path.push(next);
    if (pond.igloo !== null && isSameCell(next, pond.igloo)) {
      return { path, end: "igloo" };
    }
    if (hasCell(pond.holes, next)) {
      return { path, end: "hole" };
    }
    current = next;
  }
}

/** A cell where a slide ends, with the moves that lead there. */
interface Stop {
  readonly cell: Cell;
  readonly moves: readonly Direction[];
  readonly isIgloo: boolean;
}

/** Every place that can be reached, nearest first. */
function exploreIce(pond: Pond, from: Cell): readonly Stop[] {
  const stops: Stop[] = [{ cell: from, moves: [], isIgloo: false }];
  const seen = new Set([from.y * ICE_GRID + from.x]);
  // The list grows while it is walked through, which makes this breadth first.
  for (const stop of stops) {
    if (stop.isIgloo) {
      continue;
    }
    for (const direction of DIRECTIONS) {
      const { path, end } = slideFrom(pond, stop.cell, direction);
      const cell = path.at(-1);
      if (cell === undefined || end === "hole") {
        continue;
      }
      const key = cell.y * ICE_GRID + cell.x;
      if (!seen.has(key)) {
        seen.add(key);
        stops.push({
          cell,
          moves: [...stop.moves, direction],
          isIgloo: end === "igloo",
        });
      }
    }
  }
  return stops;
}

/**
 * Finds the shortest way to the igloo.
 *
 * @returns The moves, or `null` when the igloo cannot be reached from there.
 */
export function solveIce(
  puzzle: IcePuzzle,
  from: Cell,
): readonly Direction[] | null {
  return exploreIce(puzzle, from).find(({ isIgloo }) => isIgloo)?.moves ?? null;
}

function pick<T>(from: readonly T[], rng: Rng): T | undefined {
  return from[Math.floor(rng() * from.length)];
}

/** Different random cells. */
function scatterCells(count: number, rng: Rng): Cell[] {
  const free = Array.from({ length: ICE_GRID * ICE_GRID }, (_, index) => ({
    x: index % ICE_GRID,
    y: Math.floor(index / ICE_GRID),
  }));
  return Array.from({ length: count }, () =>
    free.splice(Math.floor(rng() * free.length), 1),
  ).flat();
}

/** Cells the shortest way passes, which makes the fish part of a good route. */
function cellsOnTheWay(puzzle: IcePuzzle): Cell[] {
  let position = puzzle.start;
  return (solveIce(puzzle, puzzle.start) ?? []).flatMap((direction) => {
    const { path } = slideFrom(puzzle, position, direction);
    position = path.at(-1) ?? position;
    return path;
  });
}

/** A pond that can always be solved, in case no random one turns out well. */
const SIMPLE_PUZZLE: IcePuzzle = {
  rocks: [
    { x: 3, y: 0 },
    { x: 6, y: 3 },
  ],
  holes: [],
  start: { x: 0, y: 7 },
  igloo: { x: 7, y: 0 },
  fish: { x: 4, y: 7 },
  best: 2,
};

/** One random pond with the igloo about `target` moves away, or `null` if it has no such place. */
function tryPuzzle(
  target: number,
  holeCount: number,
  rng: Rng,
): IcePuzzle | null {
  const cells = scatterCells(1 + ROCKS + holeCount, rng);
  const [start, ...others] = cells;
  if (start === undefined) {
    return null;
  }
  const rocks = others.slice(0, ROCKS);
  const holes = others.slice(ROCKS);
  const stops = exploreIce({ rocks, holes, igloo: null }, start);
  const igloo = pick(
    stops.filter(({ moves }) => moves.length === target),
    rng,
  )?.cell;
  if (igloo === undefined) {
    return null;
  }
  const draft = { rocks, holes, start, igloo, fish: null, best: 0 };
  // The igloo also catches whoever slides past, so there may be a shorter way now.
  return { ...draft, best: solveIce(draft, start)?.length ?? 0 };
}

/** Creates a puzzle, counted from 1, whose shortest solution has the wanted length if possible. */
export function createIcePuzzle(number: number, rng: Rng): IcePuzzle {
  const target = TARGET_MOVES[number - 1] ?? 2;
  const holeCount = number >= FIRST_HOLES ? HOLES : 0;
  let found: IcePuzzle | null = null;
  for (let count = 0; count < MAX_TRIES && found?.best !== target; count += 1) {
    const candidate = tryPuzzle(target, holeCount, rng);
    if (candidate !== null && candidate.best >= (found?.best ?? 0)) {
      found = candidate;
    }
  }
  const puzzle = found ?? SIMPLE_PUZZLE;
  const way = cellsOnTheWay(puzzle).filter(
    (cell) =>
      !isSameCell(cell, puzzle.igloo) && !isSameCell(cell, puzzle.start),
  );
  return { ...puzzle, fish: pick(way, rng) ?? null };
}

function startPuzzle(
  number: number,
  rng: Rng,
): Pick<
  IceState,
  "status" | "number" | "puzzle" | "position" | "moves" | "isHinted" | "hint"
> {
  const puzzle = createIcePuzzle(number, rng);
  return {
    status: "playing",
    number,
    puzzle,
    position: puzzle.start,
    moves: 0,
    isHinted: false,
    hint: null,
  };
}

/** Starts a game with the first puzzle. */
export function createIceGame(rng: Rng): IceState {
  return { ...startPuzzle(1, rng), perfect: 0, fish: 0, score: 0 };
}

/** Points for reaching the igloo. */
export function puzzlePoints(
  moves: number,
  best: number,
  isHinted: boolean,
): number {
  const bonus = isHinted
    ? 0
    : Math.max(0, PERFECT_POINTS - (moves - best) * EXTRA_MOVE_COST);
  return PUZZLE_POINTS + bonus;
}

/** Slides in a direction; a move that goes nowhere does not count. */
export function moveOnIce(state: IceState, direction: Direction): IceState {
  if (state.status !== "playing") {
    return state;
  }
  const { puzzle } = state;
  const { path, end } = slideFrom(puzzle, state.position, direction);
  const position = path.at(-1);
  if (position === undefined) {
    return state;
  }
  const gotFish = puzzle.fish !== null && hasCell(path, puzzle.fish);
  const moves = state.moves + 1;
  const moved: IceState = {
    ...state,
    position,
    moves,
    hint: null,
    puzzle: gotFish ? { ...puzzle, fish: null } : puzzle,
    fish: state.fish + (gotFish ? 1 : 0),
    score: state.score + (gotFish ? FISH_POINTS : 0),
  };
  if (end === "igloo") {
    const isPerfect = !state.isHinted && moves === puzzle.best;
    return {
      ...moved,
      status: "solved",
      perfect: state.perfect + (isPerfect ? 1 : 0),
      score: moved.score + puzzlePoints(moves, puzzle.best, state.isHinted),
    };
  }
  return end === "hole" ? { ...moved, status: "sunk" } : moved;
}

/** Goes on after a slide that ended a puzzle or in a hole. */
export function continueIce(state: IceState, rng: Rng): IceState {
  if (state.status === "sunk") {
    return { ...state, status: "playing", position: state.puzzle.start };
  }
  if (state.status !== "solved") {
    return state;
  }
  return state.number >= ICE_PUZZLES
    ? { ...state, status: "won" }
    : { ...state, ...startPuzzle(state.number + 1, rng) };
}

/** Puts the player back at the start of the puzzle; the moves still count. */
export function restartIce(state: IceState): IceState {
  return state.status === "playing"
    ? { ...state, position: state.puzzle.start, hint: null }
    : state;
}

/** Shows the next move of the shortest way, or that only starting over helps. */
export function askForHint(state: IceState): IceState {
  if (state.status !== "playing") {
    return state;
  }
  const way = solveIce(state.puzzle, state.position);
  return { ...state, isHinted: true, hint: way?.[0] ?? "restart" };
}
