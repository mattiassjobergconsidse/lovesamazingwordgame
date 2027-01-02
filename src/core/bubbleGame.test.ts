import { describe, expect, it } from "vitest";
import {
  BUBBLE_BOARDS,
  BUBBLE_FIELD,
  BUBBLE_RADIUS,
  DANGER_ROW,
  EXTRA_SHOTS,
  GENTLE_BUBBLE,
  MAX_ANGLE,
  NORMAL_BUBBLE,
  SHOOTER,
  START_SHOTS,
  aimAt,
  aimPath,
  angleTo,
  boardsCleared,
  bubbleCentre,
  createBubbleGame,
  shootBubble,
  swapShots,
  tickBubble,
  type Bubble,
  type BubbleColour,
  type BubbleState,
} from "./bubbleGame";

const first = () => 0;

/** Builds a board from text rows, top row first: a colour number or a dot for each place. */
function boardOf(...rows: readonly string[]): Bubble[] {
  return rows.flatMap((text, row) =>
    Array.from(text).flatMap((cell, column) =>
      cell === "."
        ? []
        : [
            {
              id: row * 9 + column + 1,
              colour: Number(cell) as BubbleColour,
              row,
              column,
            },
          ],
    ),
  );
}

function gameWith(
  bubbles: readonly Bubble[],
  changes: Partial<BubbleState> = {},
): BubbleState {
  return {
    ...createBubbleGame(first),
    bubbles,
    nextId: 500,
    current: 0,
    next: 0,
    ...changes,
  };
}

/** Shoots and waits until the bubble has landed. */
function shootAndLand(state: BubbleState, rng = first): BubbleState {
  let next = shootBubble(state, rng);
  for (let count = 0; next.flying !== null && count < 200; count += 1) {
    next = tickBubble(next, 20, rng, NORMAL_BUBBLE);
  }
  return next;
}

const kinds = (state: BubbleState) => state.effects.map(({ kind }) => kind);
const has = (state: BubbleState, row: number, column: number) =>
  state.bubbles.some(
    (bubble) => bubble.row === row && bubble.column === column,
  );

describe("the board", () => {
  it("NH-20: starts with four rows that lie in each other's gaps", () => {
    const state = createBubbleGame(Math.random);
    expect(state.bubbles).toHaveLength(9 + 8 + 9 + 8);
    expect(state.shots).toBe(START_SHOTS);
    expect(bubbleCentre({ row: 0, column: 0 }).x).toBeCloseTo(BUBBLE_RADIUS);
    expect(bubbleCentre({ row: 1, column: 0 }).x).toBeCloseTo(
      BUBBLE_RADIUS * 2,
    );
    expect(bubbleCentre({ row: 0, column: 8 }).x).toBeCloseTo(
      BUBBLE_FIELD - BUBBLE_RADIUS,
    );
  });
});

describe("aiming", () => {
  it("NH-20: points at a place on the field, but never down", () => {
    expect(angleTo({ x: SHOOTER.x, y: 10 })).toBe(0);
    expect(angleTo({ x: SHOOTER.x + 30, y: SHOOTER.y - 30 })).toBeCloseTo(
      Math.PI / 4,
    );
    const low = aimAt(createBubbleGame(first), angleTo({ x: 0, y: 200 }));
    expect(low.angle).toBe(-MAX_ANGLE);
  });

  it("NH-20: the dotted line bounces off the wall and stops at the bubbles", () => {
    const state = aimAt(gameWith(boardOf("000000000")), 1);
    const path = aimPath(state, 300, 4);
    const xs = path.map(({ x }) => x);
    const turn = xs.indexOf(Math.max(...xs));
    expect(turn).toBeGreaterThan(0);
    expect(turn).toBeLessThan(xs.length - 1);
    expect(Math.max(...xs)).toBeLessThanOrEqual(BUBBLE_FIELD - BUBBLE_RADIUS);
    expect(Math.min(...path.map(({ y }) => y))).toBeGreaterThan(BUBBLE_RADIUS);

    const left = aimPath(aimAt(state, -1), 300, 4).map(({ x }) => x);
    expect(Math.min(...left)).toBeGreaterThanOrEqual(BUBBLE_RADIUS);
  });

  it("NH-20: the line is no longer than asked for", () => {
    expect(aimPath(gameWith([]), 20, 5)).toHaveLength(4);
  });
});

describe("shooting", () => {
  it("NH-20: uses up a bubble and loads the next one", () => {
    const state = gameWith(boardOf("012"), { current: 1, next: 2 });
    const shot = shootBubble(state, first);
    expect(shot).toMatchObject({
      shots: START_SHOTS - 1,
      current: 2,
      next: 0,
      flying: { shot: 1 },
    });
    expect(shootBubble(shot, first)).toBe(shot);
    expect(swapShots(shot)).toBe(shot);
  });

  it("NH-20: reduced motion makes the shot slower", () => {
    const shot = shootBubble(gameWith(boardOf("012")), first);
    const fast = tickBubble(shot, 100, first, NORMAL_BUBBLE).flying?.y ?? 0;
    const slow = tickBubble(shot, 100, first, GENTLE_BUBBLE).flying?.y ?? 0;
    expect(slow).toBeGreaterThan(fast);
  });

  it("NH-20: the loaded bubble can be swapped for the next", () => {
    const state = swapShots(gameWith(boardOf("012"), { current: 1, next: 2 }));
    expect(state).toMatchObject({ current: 2, next: 1 });
  });

  it("NH-20: sticks to the ceiling where there is nothing else", () => {
    const state = shootAndLand(
      gameWith(boardOf("1.......1", "........", "........."), { current: 0 }),
    );
    expect(has(state, 0, 4)).toBe(true);
    expect(kinds(state)).toEqual(["stick"]);
    expect(state.streak).toBe(0);
  });
});

describe("popping", () => {
  it("NH-20: three that touch pop, and what hung on them falls down", () => {
    const state = shootAndLand(
      gameWith(boardOf("1111..111", "...00...", "...2....")),
    );
    // The two red ones and the shot pop; the blue one below loses its hold.
    expect(kinds(state)).toEqual(["pop", "drop"]);
    expect(state.score).toBe(3 * 10 + 20);
    expect(has(state, 2, 3)).toBe(false);
    expect(state.bubbles).toHaveLength(7);
    expect(state.effects[1]?.bubbles).toMatchObject([{ colour: 2 }]);
  });

  it("NH-20: two of a colour stay", () => {
    const state = shootAndLand(gameWith(boardOf("111101111")));
    expect(state.bubbles).toHaveLength(10);
    expect(kinds(state)).toEqual(["stick"]);
  });

  it("NH-20: a streak earns more, and the third pop gives a rainbow bubble", () => {
    const state = shootAndLand(
      gameWith(boardOf("111000111"), { streak: 2, bestStreak: 2 }),
    );
    expect(state).toMatchObject({
      streak: 3,
      bestStreak: 3,
      current: "rainbow",
    });
    expect(state.effects[0]?.points).toBe(4 * 10 + 2 * 10);
  });

  it("NH-20: a rainbow bubble takes the colour that pops the most", () => {
    const state = shootAndLand(
      gameWith(boardOf("222100222", "22.1002."), { current: "rainbow" }),
    );
    expect(kinds(state)[0]).toBe("pop");
    expect(state.effects[0]?.bubbles.every(({ colour }) => colour === 0)).toBe(
      true,
    );
  });

  it("NH-20: no colour is loaded that is no longer on the board", () => {
    const state = shootAndLand(gameWith(boardOf("111.00111"), { next: 0 }));
    expect(kinds(state)).toContain("pop");
    expect(state.current).toBe(1);
    expect(state.next).toBe(1);
  });
});

describe("the danger line", () => {
  it("NH-20: the lowest rows burst when a bubble crosses it", () => {
    const rows = Array.from({ length: DANGER_ROW }, (_, row) =>
      row % 2 === 0 ? "....1...." : "....1...",
    );
    const state = shootAndLand(gameWith(boardOf(...rows), { current: 0 }));
    expect(kinds(state)).toEqual(["stick", "burst"]);
    expect(Math.max(...state.bubbles.map(({ row }) => row))).toBe(
      DANGER_ROW - 4,
    );
    expect(state.status).toBe("playing");
  });
});

describe("boards and the end", () => {
  const nearlyEmpty = boardOf("1..000..1");

  it("NH-20: a few leftovers fall down, and the next board brings more bubbles", () => {
    const state = shootAndLand(gameWith(nearlyEmpty));
    expect(state).toMatchObject({
      board: 2,
      status: "playing",
      shots: START_SHOTS - 1 + EXTRA_SHOTS,
      score: 40 + 200,
    });
    expect(boardsCleared(state)).toBe(1);
    expect(kinds(state)).toEqual(["pop", "clear"]);
    expect(state.effects[1]?.bubbles).toHaveLength(2);
    expect(state.bubbles).toHaveLength(9 + 8 + 9 + 8 + 9);
  });

  it("NH-20: emptying the last board wins, also with the last bubble", () => {
    const state = shootAndLand(
      gameWith(nearlyEmpty, { board: BUBBLE_BOARDS, shots: 1 }),
    );
    expect(state.status).toBe("won");
    expect(boardsCleared(state)).toBe(BUBBLE_BOARDS);
    expect(shootBubble(state, first)).toBe(state);
  });

  it("NH-20: without bubbles the game is over", () => {
    const missed = shootAndLand(
      gameWith(boardOf("111111111"), { shots: 1, current: 0 }),
    );
    expect(missed.status).toBe("over");
    const popped = shootAndLand(gameWith(boardOf("111000111"), { shots: 1 }));
    expect(popped.status).toBe("over");
  });

  it("NH-20: effects disappear after a while", () => {
    const state = shootAndLand(gameWith(boardOf("111101111")));
    expect(tickBubble(state, 900, first, NORMAL_BUBBLE).effects).toEqual([]);
  });
});
