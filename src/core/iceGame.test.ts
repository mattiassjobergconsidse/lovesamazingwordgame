import { describe, expect, it } from "vitest";
import { isSameCell, type Cell } from "./dragonGame";
import {
  ICE_GRID,
  ICE_PUZZLES,
  askForHint,
  continueIce,
  createIceGame,
  createIcePuzzle,
  moveOnIce,
  puzzlePoints,
  restartIce,
  slideFrom,
  solveIce,
  type IcePuzzle,
  type IceState,
} from "./iceGame";

const first = () => 0;

/** A small deterministic random source. */
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

/** Builds a pond from text: S start, G igloo, # rock, O hole, F fish. */
function pondOf(rows: readonly string[], best = 1): IcePuzzle {
  const find = (sign: string): Cell[] =>
    rows.flatMap((row, y) =>
      Array.from(row).flatMap((cell, x) => (cell === sign ? [{ x, y }] : [])),
    );
  return {
    rocks: find("#"),
    holes: find("O"),
    start: find("S")[0] ?? { x: 0, y: 0 },
    igloo: find("G")[0] ?? { x: 7, y: 7 },
    fish: find("F")[0] ?? null,
    best,
  };
}

const POND = pondOf(
  [
    "S..F..#.",
    "........",
    "........",
    "........",
    "...O....",
    "........",
    "........",
    ".....G..",
  ],
  2,
);

function inPond(puzzle: IcePuzzle, changes: Partial<IceState> = {}): IceState {
  return {
    ...createIceGame(first),
    puzzle,
    position: puzzle.start,
    ...changes,
  };
}

describe("slideFrom", () => {
  it("NH-20: goes on until a rock or the edge", () => {
    const right = slideFrom(POND, { x: 0, y: 0 }, "right");
    expect(right.end).toBe("stopped");
    expect(right.path).toHaveLength(5);
    expect(right.path.at(-1)).toEqual({ x: 5, y: 0 });
    expect(slideFrom(POND, { x: 0, y: 0 }, "down").path.at(-1)).toEqual({
      x: 0,
      y: 7,
    });
    expect(slideFrom(POND, { x: 0, y: 0 }, "up").path).toEqual([]);
  });

  it("NH-20: a hole and the igloo end it too", () => {
    expect(slideFrom(POND, { x: 3, y: 0 }, "down")).toMatchObject({
      end: "hole",
      path: { length: 4 },
    });
    expect(slideFrom(POND, { x: 0, y: 7 }, "right").end).toBe("igloo");
  });
});

describe("createIcePuzzle", () => {
  it("NH-20: every puzzle can be solved, and each is longer than the one before", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const rng = seeded(seed * 7919);
      for (let number = 1; number <= ICE_PUZZLES; number += 1) {
        const puzzle = createIcePuzzle(number, rng);
        const way = solveIce(puzzle, puzzle.start);
        expect(way).toHaveLength(number + 1);
        expect(puzzle.best).toBe(number + 1);

        let position = puzzle.start;
        const passed = (way ?? []).flatMap((direction) => {
          const { path } = slideFrom(puzzle, position, direction);
          position = path.at(-1) ?? position;
          return path;
        });
        expect(position).toEqual(puzzle.igloo);
        const { fish } = puzzle;
        expect(
          fish !== null && passed.some((cell) => isSameCell(cell, fish)),
        ).toBe(true);
      }
    }
  });

  it("NH-20: holes come with the third puzzle, and nothing lies on top of each other", () => {
    const rng = seeded(42);
    expect(createIcePuzzle(2, rng).holes).toEqual([]);
    const { rocks, holes, start, igloo } = createIcePuzzle(3, rng);
    expect(holes).toHaveLength(3);
    const keys = [...rocks, ...holes, start, igloo].map(
      ({ x, y }) => y * ICE_GRID + x,
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("NH-20: falls back to a simple pond when no random one turns out well", () => {
    const puzzle = createIcePuzzle(6, first);
    expect(solveIce(puzzle, puzzle.start)).toEqual(["right", "up"]);
  });

  it("NH-20: games differ", () => {
    expect(createIceGame(seeded(5)).puzzle).not.toEqual(
      createIceGame(seeded(6)).puzzle,
    );
  });
});

describe("moving", () => {
  it("NH-20: a move that goes nowhere does not count", () => {
    const state = inPond(POND);
    expect(moveOnIce(state, "left")).toBe(state);
  });

  it("NH-20: sliding over the fish takes it", () => {
    const state = moveOnIce(inPond(POND), "right");
    expect(state).toMatchObject({ moves: 1, fish: 1, score: 50 });
    expect(state.puzzle.fish).toBeNull();
  });

  it("NH-20: the igloo solves the puzzle; the shortest way earns the full bonus", () => {
    const state = moveOnIce(moveOnIce(inPond(POND), "down"), "right");
    expect(state).toMatchObject({ status: "solved", perfect: 1, score: 200 });
    expect(moveOnIce(state, "up")).toBe(state);
    expect(askForHint(state)).toBe(state);
    expect(restartIce(state)).toBe(state);
  });

  it("NH-20: a hole brings the player back to the start, and the moves still count", () => {
    const sunk = moveOnIce(inPond(POND, { position: { x: 3, y: 0 } }), "down");
    expect(sunk.status).toBe("sunk");
    expect(continueIce(sunk, first)).toMatchObject({
      status: "playing",
      position: POND.start,
      moves: 1,
    });
  });

  it("NH-20: starting over keeps the moves", () => {
    const moved = moveOnIce(inPond(POND), "right");
    expect(restartIce(moved)).toMatchObject({
      position: POND.start,
      moves: 1,
    });
  });
});

describe("hints", () => {
  it("NH-20: show the next move, and cost the bonus", () => {
    const hinted = askForHint(inPond(POND));
    expect(hinted.hint).toBe("right");
    const state = moveOnIce(moveOnIce(hinted, "right"), "down");
    expect(state).toMatchObject({
      status: "solved",
      hint: null,
      perfect: 0,
      // The puzzle and the fish, but no bonus for the shortest way.
      score: 100 + 50,
    });
  });

  it("NH-20: say so when there is no way left", () => {
    const stuck = pondOf([
      "S#......",
      "#.......",
      "........",
      "........",
      "........",
      "........",
      "........",
      ".......G",
    ]);
    expect(solveIce(stuck, stuck.start)).toBeNull();
    expect(askForHint(inPond(stuck)).hint).toBe("restart");
  });
});

describe("points and the end", () => {
  it("NH-20: every extra move takes a little off the bonus", () => {
    expect(puzzlePoints(3, 3, false)).toBe(200);
    expect(puzzlePoints(5, 3, false)).toBe(160);
    expect(puzzlePoints(30, 3, false)).toBe(100);
    expect(puzzlePoints(3, 3, true)).toBe(100);
  });

  it("NH-20: goes on to the next puzzle, and the last one wins", () => {
    const solved = inPond(POND, { status: "solved", score: 300, moves: 4 });
    expect(continueIce(solved, seeded(3))).toMatchObject({
      status: "playing",
      number: 2,
      moves: 0,
      score: 300,
      isHinted: false,
    });
    expect(continueIce({ ...solved, number: ICE_PUZZLES }, first).status).toBe(
      "won",
    );
    const playing = inPond(POND);
    expect(continueIce(playing, first)).toBe(playing);
  });
});
