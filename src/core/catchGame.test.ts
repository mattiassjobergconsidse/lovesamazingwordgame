import { describe, expect, it } from "vitest";
import { makeRng } from "../../tests/factories";
import {
  BASKET_SPEED,
  BASKET_WIDTH,
  BASKET_Y,
  CATCH_DEPTH,
  COMBO_STEP,
  EFFECT_MS,
  FIELD_SIZE,
  FRUIT_POINTS,
  GENTLE_CATCH,
  GOLDEN_POINTS,
  GROUND_Y,
  MAX_LIVES,
  MAX_MULTIPLIER,
  NORMAL_CATCH,
  POWER_MS,
  START_LIVES,
  comboMultiplier,
  createCatchGame,
  isFruit,
  isRush,
  moveBasket,
  setBasketX,
  tickCatch,
  type CatchState,
  type FallingItem,
  type ItemKind,
} from "./catchGame";

const rng = () => 0.5;

const itemAt = (x: number, y: number, kind: ItemKind = "apple") =>
  ({ id: 1, x, y, kind }) satisfies FallingItem;

function withItems(items: FallingItem[], patch: Partial<CatchState> = {}) {
  // A long spawn delay keeps the test free of extra items.
  return { ...createCatchGame(), spawnInMs: 100_000, items, ...patch };
}

/** One frame in which an item just above the basket's middle is caught. */
function catchOne(kind: ItemKind, patch: Partial<CatchState> = {}) {
  return tickCatch(
    withItems([itemAt(50, BASKET_Y - 0.1, kind)], patch),
    16,
    rng,
    NORMAL_CATCH,
  );
}

describe("steering", () => {
  it("NH-11: keeps the basket inside the field", () => {
    const state = createCatchGame();
    expect(setBasketX(state, -50).basketX).toBe(BASKET_WIDTH / 2);
    expect(setBasketX(state, 500).basketX).toBe(FIELD_SIZE - BASKET_WIDTH / 2);
    expect(moveBasket(state, 10).basketX).toBe(state.basketX + 10);
  });

  it("NH-11: the basket glides at a steady speed while steering", () => {
    const state = withItems([]);
    const right = tickCatch(state, 100, rng, NORMAL_CATCH, 1);
    const left = tickCatch(state, 100, rng, NORMAL_CATCH, -1);
    expect(right.basketX).toBeCloseTo(50 + BASKET_SPEED / 10);
    expect(left.basketX).toBeCloseTo(50 - BASKET_SPEED / 10);
    expect(tickCatch(state, 100, rng, NORMAL_CATCH).basketX).toBe(50);
  });
});

describe("falling", () => {
  it("NH-11: spawns an item on the first tick, deterministically", () => {
    const next = tickCatch(createCatchGame(), 50, rng, NORMAL_CATCH);
    expect(next.items).toHaveLength(1);
    expect(next.items[0]?.kind).toBe("pear");
    expect(next.nextId).toBe(1);
  });

  it("NH-11: items fall at the configured speed", () => {
    const next = tickCatch(withItems([itemAt(10, 0)]), 1000, rng, NORMAL_CATCH);
    expect(next.items[0]?.y).toBeCloseTo(NORMAL_CATCH.speed);
  });

  it("NH-11: items fall faster towards the end of a normal round, but not in the gentle one", () => {
    const late = { elapsedMs: 45_000 };
    const fallen = (config: typeof NORMAL_CATCH) =>
      tickCatch(withItems([itemAt(10, 0)], late), 1000, rng, config).items[0]
        ?.y ?? 0;
    expect(fallen(NORMAL_CATCH)).toBeGreaterThan(NORMAL_CATCH.speed * 1.4);
    expect(fallen(GENTLE_CATCH)).toBeCloseTo(GENTLE_CATCH.speed);
  });

  it("NH-11: the gentle variant falls slower and drops less than the normal one", () => {
    expect(GENTLE_CATCH.speed).toBeLessThan(NORMAL_CATCH.speed);
    expect(GENTLE_CATCH.spawnEveryMs).toBeGreaterThan(
      NORMAL_CATCH.spawnEveryMs,
    );
  });

  it("NH-11: every kind of item can fall", () => {
    const random = makeRng(7);
    const seen = new Set<ItemKind>();
    let state = createCatchGame();
    for (let i = 0; i < 400; i += 1) {
      state = tickCatch(
        { ...state, items: [], elapsedMs: 0 },
        NORMAL_CATCH.spawnEveryMs,
        random,
        NORMAL_CATCH,
      );
      state.items.forEach(({ kind }) => seen.add(kind));
    }
    expect([...seen].sort()).toEqual([
      "apple",
      "bomb",
      "clock",
      "golden",
      "grapes",
      "heart",
      "magnet",
      "orange",
      "pear",
    ]);
  });

  it("NH-11: the final rush drops twice as much and no bombs", () => {
    const start = {
      ...createCatchGame(),
      elapsedMs: NORMAL_CATCH.durationMs - NORMAL_CATCH.rushMs,
    };
    expect(isRush(start, NORMAL_CATCH)).toBe(true);
    expect(isRush(createCatchGame(), NORMAL_CATCH)).toBe(false);
    expect(isRush(createCatchGame(), GENTLE_CATCH)).toBe(false);

    // A roll of 0 is a bomb outside the rush.
    const count = (state: CatchState) =>
      tickCatch(state, NORMAL_CATCH.spawnEveryMs - 1, () => 0, NORMAL_CATCH)
        .items;
    expect(count(createCatchGame()).map(({ kind }) => kind)).toEqual(["bomb"]);
    expect(count(start).map(({ kind }) => kind)).toEqual(["apple", "apple"]);
  });
});

describe("catching", () => {
  it("NH-11: catching a fruit scores points, extends the combo and shows an effect", () => {
    const next = catchOne("pear");
    expect(next).toMatchObject({
      score: FRUIT_POINTS,
      combo: 1,
      bestCombo: 1,
      items: [],
    });
    expect(next.effects).toEqual([
      expect.objectContaining({
        kind: "fruit",
        points: FRUIT_POINTS,
        ageMs: 0,
      }),
    ]);
  });

  it("NH-11: a golden apple is worth more", () => {
    const next = catchOne("golden");
    expect(next.score).toBe(GOLDEN_POINTS);
    expect(next.effects[0]?.kind).toBe("golden");
  });

  it("NH-11: fruits in a row multiply the points, up to a limit", () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(COMBO_STEP - 1)).toBe(1);
    expect(comboMultiplier(COMBO_STEP)).toBe(2);
    expect(comboMultiplier(1000)).toBe(MAX_MULTIPLIER);
    expect(catchOne("apple", { combo: COMBO_STEP }).score).toBe(
      FRUIT_POINTS * 2,
    );
  });

  it("NH-11: the catching area is exactly as wide as the basket", () => {
    const half = BASKET_WIDTH / 2;
    const scoreAt = (x: number) =>
      tickCatch(withItems([itemAt(x, BASKET_Y - 0.1)]), 16, rng, NORMAL_CATCH)
        .score;
    expect(scoreAt(50 + half)).toBe(FRUIT_POINTS);
    expect(scoreAt(50 - half)).toBe(FRUIT_POINTS);
    expect(scoreAt(50 + half + 0.5)).toBe(0);
  });

  it("NH-11: a late slide still scoops up an item just below the rim, but not one near the ground", () => {
    const scoreFrom = (y: number) =>
      tickCatch(withItems([itemAt(50, y)]), 16, rng, NORMAL_CATCH).score;
    expect(scoreFrom(BASKET_Y + CATCH_DEPTH - 0.1)).toBe(FRUIT_POINTS);
    expect(scoreFrom(BASKET_Y + CATCH_DEPTH)).toBe(0);
  });

  it("NH-11: missing a fruit only breaks the combo", () => {
    const next = tickCatch(
      withItems([itemAt(5, GROUND_Y - 0.1)], { combo: 7, bestCombo: 7 }),
      16,
      rng,
      NORMAL_CATCH,
    );
    expect(next).toMatchObject({
      score: 0,
      lives: START_LIVES,
      combo: 0,
      bestCombo: 7,
      items: [],
    });
    expect(next.effects[0]?.kind).toBe("splat");
  });

  it("NH-11: letting a bomb pass is free", () => {
    const next = tickCatch(
      withItems([itemAt(5, GROUND_Y - 0.1, "bomb")], { combo: 7 }),
      16,
      rng,
      NORMAL_CATCH,
    );
    expect(next).toMatchObject({ lives: START_LIVES, combo: 7, effects: [] });
  });

  it("NH-11: catching a bomb costs a life and the combo; the last life ends the game", () => {
    expect(catchOne("bomb", { combo: 6 })).toMatchObject({
      lives: START_LIVES - 1,
      combo: 0,
      status: "playing",
    });
    expect(catchOne("bomb", { lives: 1 })).toMatchObject({
      lives: 0,
      status: "over",
    });
  });

  it("NH-11: effects disappear after a moment", () => {
    const shown = catchOne("apple");
    expect(
      tickCatch(shown, EFFECT_MS - 1, rng, NORMAL_CATCH).effects,
    ).toHaveLength(1);
    expect(tickCatch(shown, EFFECT_MS, rng, NORMAL_CATCH).effects).toEqual([]);
  });
});

describe("power-ups", () => {
  it("NH-11: a heart gives a life, up to the maximum", () => {
    expect(catchOne("heart", { lives: 1 }).lives).toBe(2);
    expect(catchOne("heart", { lives: MAX_LIVES }).lives).toBe(MAX_LIVES);
  });

  it("NH-11: the magnet pulls fruit towards the basket but leaves bombs alone", () => {
    const magnet = catchOne("magnet");
    expect(magnet.magnetMs).toBe(POWER_MS);
    const next = tickCatch(
      {
        ...magnet,
        items: [itemAt(10, 20), { ...itemAt(90, 20, "bomb"), id: 2 }],
      },
      100,
      rng,
      NORMAL_CATCH,
    );
    expect(next.items[0]?.x).toBeGreaterThan(10);
    expect(next.items[1]?.x).toBe(90);
    // Close to the basket the fruit settles instead of jittering around it.
    const near = tickCatch(
      { ...magnet, items: [itemAt(51, 20)] },
      100,
      rng,
      NORMAL_CATCH,
    );
    expect(near.items[0]?.x).toBe(50);
  });

  it("NH-11: the clock halves the speed until it runs out", () => {
    const slowed = catchOne("clock");
    expect(slowed.slowMs).toBe(POWER_MS);
    const next = tickCatch(
      { ...slowed, elapsedMs: 0, items: [itemAt(10, 0)] },
      1000,
      rng,
      NORMAL_CATCH,
    );
    expect(next.items[0]?.y).toBeCloseTo(NORMAL_CATCH.speed / 2);
    expect(next.slowMs).toBe(POWER_MS - 1000);
    expect(tickCatch(next, POWER_MS, rng, NORMAL_CATCH).slowMs).toBe(0);
  });

  it("NH-11: only fruit counts as fruit", () => {
    expect(isFruit("grapes")).toBe(true);
    expect(isFruit("golden")).toBe(true);
    expect(isFruit("bomb")).toBe(false);
    expect(isFruit("heart")).toBe(false);
  });
});

describe("end of the round", () => {
  it("NH-11: the game ends when time runs out and then stays unchanged", () => {
    const over = tickCatch(
      withItems([], { elapsedMs: NORMAL_CATCH.durationMs - 10 }),
      50,
      rng,
      NORMAL_CATCH,
    );
    expect(over.status).toBe("over");
    expect(tickCatch(over, 50, rng, NORMAL_CATCH)).toBe(over);
  });
});
