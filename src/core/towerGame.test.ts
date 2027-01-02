import { describe, expect, it } from "vitest";
import {
  BASE_WIDTH,
  GENTLE_TOWER,
  GROW_STREAK,
  NORMAL_TOWER,
  TOWER_GOAL,
  TOWER_HEARTS,
  createTowerGame,
  dropBlock,
  floorsBuilt,
  swingSpeed,
  tickTower,
  type TowerState,
} from "./towerGame";

/** Drops a block with its centre at `x`. */
function dropAt(state: TowerState, x: number): TowerState {
  return dropBlock({ ...state, swing: { ...state.swing, x } });
}

const topOf = (state: TowerState) => state.blocks.at(-1);

describe("swinging", () => {
  it("NH-20: the block moves with the configured speed and turns at the sides", () => {
    const start = createTowerGame();
    const moved = tickTower(start, 1000, NORMAL_TOWER);
    expect(moved.swing.x - start.swing.x).toBeCloseTo(NORMAL_TOWER.firstSpeed);

    const right = tickTower(moved, 2000, NORMAL_TOWER);
    expect(right.swing).toMatchObject({ x: 90, direction: -1 });
    const left = tickTower(right, 5000, NORMAL_TOWER);
    expect(left.swing).toMatchObject({ x: 10, direction: 1 });
  });

  it("NH-20: gets faster with the height up to a limit, but never with reduced motion", () => {
    expect(swingSpeed(5, NORMAL_TOWER)).toBeGreaterThan(
      swingSpeed(0, NORMAL_TOWER),
    );
    expect(swingSpeed(500, NORMAL_TOWER)).toBe(NORMAL_TOWER.maxSpeed);
    expect(swingSpeed(25, GENTLE_TOWER)).toBe(swingSpeed(0, GENTLE_TOWER));
  });

  it("NH-20: the next block comes from the other side", () => {
    const first = dropAt(createTowerGame(), 50);
    expect(first.swing).toMatchObject({ x: 90, direction: -1 });
    expect(dropAt(first, 50).swing).toMatchObject({ x: 10, direction: 1 });
  });
});

describe("dropBlock", () => {
  it("NH-20: cuts off what hangs over the edge", () => {
    const state = dropAt(createTowerGame(), 60);

    expect(topOf(state)).toEqual({ x: 55, width: BASE_WIDTH - 10 });
    expect(state.effects).toMatchObject([
      { kind: "drop", points: 10, floor: 1, scrap: { x: 74, width: 10 } },
    ]);
    expect(state.swing.width).toBe(BASE_WIDTH - 10);
    expect(state).toMatchObject({ score: 10, streak: 0, status: "playing" });
  });

  it("NH-20: cuts the left side too", () => {
    const state = dropAt(createTowerGame(), 40);
    expect(topOf(state)).toEqual({ x: 45, width: BASE_WIDTH - 10 });
    expect(state.effects[0]?.scrap).toEqual({ x: 26, width: 10 });
  });

  it("NH-20: a nearly perfect drop snaps into place and keeps its width", () => {
    const state = dropAt(createTowerGame(), 51.5);
    expect(topOf(state)).toEqual({ x: 50, width: BASE_WIDTH });
    expect(state.effects).toMatchObject([{ kind: "perfect", scrap: null }]);
    expect(state).toMatchObject({ score: 20, streak: 1 });
  });

  it("NH-20: a streak earns more each time and makes the block grow, but not beyond the base", () => {
    let state = dropAt(createTowerGame(), 62);
    const narrow = state.swing.width;
    const points: number[] = [];
    for (let count = 1; count <= GROW_STREAK; count += 1) {
      const before = state.score;
      state = dropAt(state, topOf(state)?.x ?? 0);
      points.push(state.score - before);
      expect(state.swing.width > narrow).toBe(count >= GROW_STREAK);
    }
    expect(points).toEqual([20, 25, 30]);
    for (let count = 0; count < 5; count += 1) {
      state = dropAt(state, topOf(state)?.x ?? 0);
    }
    expect(state.swing.width).toBe(BASE_WIDTH);
    expect(state.bestStreak).toBe(8);
  });

  it("NH-20: a sliver is widened, so the tower never becomes a needle", () => {
    const state = dropAt(createTowerGame(), 50 + BASE_WIDTH - 1);
    expect(topOf(state)?.width).toBe(7);
  });

  it("NH-20: a miss costs a heart, ends the streak and repairs a narrow top", () => {
    const narrow = dropAt(createTowerGame(), 80);
    const streak = dropAt(narrow, topOf(narrow)?.x ?? 0);
    const state = dropAt(streak, 10);

    expect(state).toMatchObject({
      hearts: TOWER_HEARTS - 1,
      streak: 0,
      status: "playing",
    });
    expect(floorsBuilt(state)).toBe(floorsBuilt(streak));
    expect(topOf(state)?.width).toBe(16);
    expect(state.swing.width).toBe(16);
    expect(state.effects.at(-1)).toMatchObject({ kind: "miss", points: 0 });
  });

  it("NH-20: the last heart ends the game and later drops are ignored", () => {
    let state = createTowerGame();
    for (let count = 0; count < TOWER_HEARTS; count += 1) {
      state = dropAt(state, 90);
    }
    expect(state).toMatchObject({ status: "over", hearts: 0 });
    expect(dropBlock(state)).toBe(state);
  });

  it("NH-20: reaching the goal wins", () => {
    let state = createTowerGame();
    for (let count = 0; count < TOWER_GOAL; count += 1) {
      expect(state.status).toBe("playing");
      state = dropAt(state, 50);
    }
    expect(state.status).toBe("won");
    expect(floorsBuilt(state)).toBe(TOWER_GOAL);
  });
});

describe("effects", () => {
  it("NH-20: disappear after a while, also when the game is over", () => {
    const dropped = {
      ...dropAt(createTowerGame(), 60),
      status: "over" as const,
    };
    const soon = tickTower(dropped, 400, NORMAL_TOWER);
    expect(soon.effects).toHaveLength(1);
    expect(soon.swing).toEqual(dropped.swing);
    expect(tickTower(soon, 600, NORMAL_TOWER).effects).toEqual([]);
  });
});
