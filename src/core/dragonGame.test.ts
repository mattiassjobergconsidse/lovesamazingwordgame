import { describe, expect, it } from "vitest";
import {
  DRAGON_GOAL,
  DRAGON_GRID,
  DRAGON_HEARTS,
  GENTLE_DRAGON,
  NORMAL_DRAGON,
  TREATS_PER_LEVEL,
  createDragonGame,
  dragonLevel,
  dragonStepMs,
  glide,
  isSameCell,
  steerDragon,
  tickDragon,
  type Cell,
  type DragonState,
} from "./dragonGame";

/** Always the first free cell, counted from the top left. */
const first = () => 0;

const FAR_TREAT: Cell = { x: 0, y: 11 };

/** A flying dragon whose head is at (6, 6), with the treat out of its way. */
function flying(changes: Partial<DragonState> = {}): DragonState {
  return {
    ...createDragonGame(first),
    status: "playing",
    treat: FAR_TREAT,
    ...changes,
  };
}

/** Lets exactly one step happen. */
function step(state: DragonState): DragonState {
  return tickDragon(
    { ...state, stepMs: 0 },
    dragonStepMs(state.eaten, NORMAL_DRAGON),
    first,
    NORMAL_DRAGON,
  );
}

const head = (state: DragonState) => state.body[0];

describe("starting and steering", () => {
  it("NH-20: waits in the middle until a direction is picked", () => {
    const start = createDragonGame(first);
    expect(start).toMatchObject({ status: "waiting", treat: { x: 0, y: 0 } });
    expect(tickDragon(start, 5000, first, NORMAL_DRAGON).body).toEqual(
      start.body,
    );

    const up = steerDragon(start, "up");
    expect(up).toMatchObject({ status: "playing", direction: "up" });
    expect(head(step({ ...up, treat: FAR_TREAT }))).toEqual({ x: 6, y: 5 });
  });

  it("NH-20: cannot turn straight back, neither waiting nor flying", () => {
    const start = createDragonGame(first);
    expect(steerDragon(start, "left")).toBe(start);
    const state = flying();
    expect(steerDragon(state, "left")).toBe(state);
    expect(steerDragon(state, "right")).toBe(state);
  });

  it("NH-20: remembers two quick turns and makes one per step", () => {
    let state = steerDragon(steerDragon(flying(), "up"), "left");
    expect(steerDragon(state, "down")).toBe(state);
    state = step(state);
    expect(head(state)).toEqual({ x: 6, y: 5 });
    state = step(state);
    expect(head(state)).toEqual({ x: 5, y: 5 });
    expect(state.turns).toEqual([]);
  });

  it("NH-20: flies out on one side and in on the other", () => {
    const state = step(
      flying({
        body: [
          { x: 11, y: 3 },
          { x: 10, y: 3 },
          { x: 9, y: 3 },
        ],
      }),
    );
    expect(head(state)).toEqual({ x: 0, y: 3 });
    expect(state.status).toBe("playing");
  });
});

describe("pace", () => {
  it("NH-20: moves only when a step is due", () => {
    const state = flying();
    const almost = tickDragon(state, 200, first, NORMAL_DRAGON);
    expect(almost.body).toBe(state.body);
    expect(head(tickDragon(almost, 50, first, NORMAL_DRAGON))).toEqual({
      x: 7,
      y: 6,
    });
  });

  it("NH-20: every level is faster up to a limit, but never with reduced motion", () => {
    expect(dragonLevel(TREATS_PER_LEVEL - 1)).toBe(1);
    expect(dragonLevel(TREATS_PER_LEVEL)).toBe(2);
    expect(dragonStepMs(TREATS_PER_LEVEL, NORMAL_DRAGON)).toBeLessThan(
      dragonStepMs(0, NORMAL_DRAGON),
    );
    expect(dragonStepMs(500, NORMAL_DRAGON)).toBe(NORMAL_DRAGON.fastestStepMs);
    expect(dragonStepMs(25, GENTLE_DRAGON)).toBe(
      dragonStepMs(0, GENTLE_DRAGON),
    );
  });
});

describe("eating", () => {
  it("NH-20: a treat gives points, one more segment and a new treat", () => {
    const state = step(flying({ treat: { x: 7, y: 6 } }));
    expect(state).toMatchObject({ eaten: 1, score: 10, treat: { x: 0, y: 0 } });
    expect(state.body).toHaveLength(4);
    expect(state.effects).toMatchObject([{ kind: "chomp", points: 10 }]);
  });

  it("NH-20: every fourth treat brings a golden apple that leaves by itself", () => {
    const state = step(flying({ eaten: 3, treat: { x: 7, y: 6 } }));
    expect(state.star).toMatchObject({ x: 1, y: 0 });
    expect(tickDragon(state, 7000, first, NORMAL_DRAGON).star).toBeNull();
  });

  it("NH-20: the golden apple is worth 50 points and does not make the tail longer", () => {
    const state = step(flying({ star: { x: 7, y: 6, msLeft: 5000 } }));
    expect(state).toMatchObject({ score: 50, star: null, eaten: 0 });
    expect(state.body).toHaveLength(3);
  });

  it("NH-20: each level adds a rock, away from the head and the middle row", () => {
    const state = step(
      flying({ eaten: TREATS_PER_LEVEL - 1, treat: { x: 7, y: 6 } }),
    );
    expect(state.rocks).toHaveLength(1);
    expect(state.rocks[0]?.y).not.toBe(6);
    expect(state.effects.map(({ kind }) => kind)).toEqual(["chomp", "level"]);

    const crowded = Array.from({ length: 100 }, (_, index) => index / 100);
    for (const roll of crowded) {
      const { rocks, treat } = tickDragon(
        flying({ eaten: TREATS_PER_LEVEL - 1, treat: { x: 7, y: 6 } }),
        300,
        () => roll,
        NORMAL_DRAGON,
      );
      const rock = rocks[0] ?? { x: 7, y: 6 };
      expect(rock.y).not.toBe(6);
      expect(treat !== null && isSameCell(rock, treat)).toBe(false);
      expect(
        Math.abs(rock.x - 7) + Math.abs(rock.y - 6),
      ).toBeGreaterThanOrEqual(4);
    }
  });

  it("NH-20: the last treat wins", () => {
    const state = step(
      flying({ eaten: DRAGON_GOAL - 1, treat: { x: 7, y: 6 } }),
    );
    expect(state).toMatchObject({ status: "won", treat: null });
    expect(steerDragon(state, "up")).toBe(state);
  });

  it("NH-20: a full field has no room for another treat, which is not an error", () => {
    const body: Cell[] = [];
    for (let y = 0; y < DRAGON_GRID; y += 1) {
      for (let x = 0; x < DRAGON_GRID; x += 1) {
        if (x !== 7 || y !== 6) {
          body.push({ x, y });
        }
      }
    }
    const ordered = [
      { x: 6, y: 6 },
      ...body.filter((cell) => !isSameCell(cell, { x: 6, y: 6 })),
    ];
    const state = step(
      flying({
        body: ordered,
        eaten: TREATS_PER_LEVEL * 4 - 1,
        treat: { x: 7, y: 6 },
      }),
    );
    expect(state).toMatchObject({ treat: null, star: null, rocks: [] });
  });
});

describe("crashing", () => {
  const rockAhead = { rocks: [{ x: 7, y: 6 }] };

  it("NH-20: a rock costs a heart and the dragon waits in the middle again", () => {
    const state = step(flying(rockAhead));
    expect(state).toMatchObject({
      status: "waiting",
      hearts: DRAGON_HEARTS - 1,
      direction: "right",
    });
    expect(head(state)).toEqual({ x: 6, y: 6 });
    expect(state.effects).toMatchObject([
      { kind: "crash", cell: { x: 7, y: 6 } },
    ]);
  });

  it("NH-20: biting the tail is a crash, and half of the tail is lost", () => {
    const body: Cell[] = [
      { x: 5, y: 3 },
      { x: 5, y: 4 },
      { x: 6, y: 4 },
      { x: 6, y: 3 },
      { x: 6, y: 2 },
      { x: 5, y: 2 },
      { x: 4, y: 2 },
      { x: 3, y: 2 },
    ];
    const state = step(flying({ body, direction: "up", turns: ["right"] }));
    expect(state.hearts).toBe(DRAGON_HEARTS - 1);
    expect(state.body).toHaveLength(4);
  });

  it("NH-20: following the tip of the tail is safe, because it moves away", () => {
    const body: Cell[] = [
      { x: 5, y: 5 },
      { x: 5, y: 4 },
      { x: 6, y: 4 },
      { x: 6, y: 5 },
    ];
    expect(
      step(flying({ body, direction: "down", turns: ["right"] })),
    ).toMatchObject({ status: "playing", hearts: DRAGON_HEARTS });
  });

  it("NH-20: a treat under the restarted dragon moves away", () => {
    const state = step(flying({ ...rockAhead, treat: { x: 5, y: 6 } }));
    expect(state.treat).toEqual({ x: 0, y: 0 });
  });

  it("NH-20: the last heart ends the game with the dragon where it crashed", () => {
    const before = flying({ ...rockAhead, hearts: 1 });
    const state = step(before);
    expect(state).toMatchObject({ status: "over", hearts: 0 });
    expect(state.body).toEqual(before.body);
    expect(tickDragon(state, 1000, first, NORMAL_DRAGON).effects).toEqual([]);
  });
});

describe("glide", () => {
  it("NH-20: moves smoothly between two cells", () => {
    expect(glide({ x: 2, y: 3 }, { x: 3, y: 3 }, 0.25)).toEqual([
      { x: 2.25, y: 3 },
    ]);
  });

  it("NH-20: shows a part that crosses the edge on both sides", () => {
    expect(glide({ x: 11, y: 3 }, { x: 0, y: 3 }, 0.5)).toEqual([
      { x: -0.5, y: 3 },
      { x: 11.5, y: 3 },
    ]);
    expect(glide({ x: 4, y: 0 }, { x: 4, y: 11 }, 0.5)).toEqual([
      { x: 4, y: 11.5 },
      { x: 4, y: -0.5 },
    ]);
    expect(glide({ x: 11, y: 3 }, { x: 0, y: 3 }, 1)).toEqual([{ x: 0, y: 3 }]);
  });
});
