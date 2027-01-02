import { describe, expect, it } from "vitest";
import {
  GENTLE_HOP,
  HOP_FIELD,
  HOP_GOAL,
  HOP_HEARTS,
  NORMAL_HOP,
  ROCKET_MS,
  createHopGame,
  hopScore,
  tickHop,
  type CloudKind,
  type HopCloud,
  type HopState,
  type HopSteering,
} from "./hopGame";

const still: HopSteering = { kind: "keys", direction: 0 };
const half = () => 0.5;

/** A small deterministic random source, so whole games can be played. */
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

function cloudAt(y: number, kind: CloudKind = "cloud", x = 50): HopCloud {
  return { id: 900, kind, x, y, width: 20, vx: 0 };
}

/** A player in the middle of an otherwise empty sky. */
function inSky(changes: Partial<HopState> = {}): HopState {
  return {
    ...createHopGame(half),
    x: 50,
    y: 100,
    vy: -50,
    camera: 50,
    clouds: [],
    items: [],
    builtTo: HOP_GOAL,
    ...changes,
  };
}

const tick = (
  state: HopState,
  dtMs = 50,
  steering: HopSteering = still,
): HopState => tickHop(state, dtMs, half, NORMAL_HOP, steering);

const kinds = (state: HopState) => state.effects.map(({ kind }) => kind);

describe("the sky", () => {
  it("NH-20: every cloud of the path can be reached from the one below", () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const rng = seeded(seed * 991);
      const path = new Map<number, HopCloud>();
      let state = createHopGame(rng);
      for (let y = 0; y < HOP_GOAL; y += 40) {
        state = tickHop({ ...state, y, vy: 1 }, 1, rng, NORMAL_HOP, still);
        for (const cloud of state.clouds) {
          if (cloud.kind !== "fragile" && !path.has(cloud.id)) {
            path.set(cloud.id, cloud);
          }
        }
      }
      const clouds = [...path.values()].sort((a, b) => a.y - b.y);
      expect(clouds.length).toBeGreaterThan(80);
      clouds.slice(1).forEach((cloud, index) => {
        const below = clouds[index];
        expect(cloud.y - (below?.y ?? 0)).toBeLessThan(30);
        expect(cloud.x - cloud.width / 2).toBeGreaterThanOrEqual(-0.5);
        expect(cloud.x + cloud.width / 2).toBeLessThanOrEqual(HOP_FIELD + 0.5);
      });
    }
  });

  it("NH-20: gets harder on the way up: wider gaps and smaller clouds", () => {
    const low = createHopGame(half).clouds.slice(1, 3);
    const high = tick(inSky({ y: 1700, vy: 10, builtTo: 1700 })).clouds;
    const gap = (clouds: readonly HopCloud[]) =>
      (clouds[1]?.y ?? 0) - (clouds[0]?.y ?? 0);
    expect(gap(high)).toBeGreaterThan(gap(low));
    expect(high[0]?.width).toBeLessThan(low[0]?.width ?? 0);
  });

  it("NH-20: what is below the view is dropped, and nothing grows above the moon", () => {
    const state = tick(
      inSky({
        y: HOP_GOAL - 5,
        vy: 1,
        clouds: [cloudAt(20)],
        builtTo: HOP_GOAL,
      }),
    );
    expect(state.clouds).toEqual([]);
    expect(state.camera).toBeGreaterThan(HOP_GOAL - 100);
  });
});

describe("moving", () => {
  it("NH-20: keys speed the player up and the edges are joined", () => {
    let state = inSky({ x: 2, vy: 80 });
    for (let step = 0; step < 6; step += 1) {
      state = tick(state, 50, { kind: "keys", direction: -1 });
    }
    expect(state.x).toBeGreaterThan(70);
    expect(state.vx).toBe(-85);
  });

  it("NH-20: moves to the pointer and stays there", () => {
    let state = inSky({ vy: 300 });
    for (let step = 0; step < 60; step += 1) {
      state = tick(state, 20, { kind: "pointer", x: 80 });
    }
    expect(Math.abs(state.x - 80)).toBeLessThan(3);
    expect(Math.abs(state.vx)).toBeLessThan(1);
  });

  it("NH-20: drifting clouds turn around at the sides", () => {
    const drift = { ...cloudAt(150, "drift", 89), vx: 24 };
    const turned = tick(inSky({ clouds: [drift], vy: 60 }), 100).clouds[0];
    expect(turned).toMatchObject({ x: 90, vx: -24 });
    const left = { ...drift, x: 11, vx: -24 };
    expect(
      tick(inSky({ clouds: [left], vy: 60 }), 100).clouds[0],
    ).toMatchObject({ x: 10, vx: 24 });
  });

  it("NH-20: reduced motion slows everything down", () => {
    const fast = tickHop(inSky(), 100, half, NORMAL_HOP, still);
    const slow = tickHop(inSky(), 100, half, GENTLE_HOP, still);
    expect(100 - slow.y).toBeLessThan(100 - fast.y);
  });
});

describe("landing", () => {
  it("NH-20: bounces off a cloud only on the way down", () => {
    const down = tick(inSky({ clouds: [cloudAt(99)] }));
    expect(down).toMatchObject({ y: 99, vy: 100 });
    expect(kinds(down)).toEqual(["bounce"]);

    const up = tick(inSky({ clouds: [cloudAt(101)], vy: 50 }));
    expect(kinds(up)).toEqual([]);
    const beside = tick(inSky({ clouds: [cloudAt(99, "cloud", 20)] }));
    expect(kinds(beside)).toEqual([]);
  });

  it("NH-20: a spring goes higher and a grey cloud breaks", () => {
    const spring = tick(inSky({ clouds: [cloudAt(99, "spring")] }));
    expect(spring.vy).toBe(150);
    expect(kinds(spring)).toEqual(["spring"]);

    const fragile = tick(inSky({ clouds: [cloudAt(99, "fragile")] }));
    expect(fragile).toMatchObject({ vy: 100, clouds: [] });
    expect(kinds(fragile)).toEqual(["break"]);
  });
});

describe("items", () => {
  it("NH-20: a star is worth 50 points on top of the height", () => {
    const state = tick(
      inSky({ items: [{ id: 5, kind: "star", x: 52, y: 105 }], height: 100 }),
    );
    expect(state).toMatchObject({ stars: 1, items: [] });
    expect(hopScore(state)).toBe(150);
    expect(state.effects).toMatchObject([{ kind: "star", points: 50 }]);
  });

  it("NH-20: a rocket carries the player up for a while", () => {
    let state = tick(
      inSky({ items: [{ id: 5, kind: "rocket", x: 50, y: 105 }] }),
    );
    expect(state.rocketMs).toBe(ROCKET_MS);
    for (let step = 0; step < 34; step += 1) {
      state = tick(state);
    }
    expect(state.y).toBeGreaterThan(300);
    expect(state.rocketMs).toBe(0);
    expect(tick(state).vy).toBeLessThan(130);
  });
});

describe("falling and winning", () => {
  it("NH-20: a fall costs a heart and a wide cloud catches the player", () => {
    const state = tick(inSky({ y: 42.5, x: 10 }));
    expect(state).toMatchObject({
      hearts: HOP_HEARTS - 1,
      status: "playing",
      x: 50,
      y: 72,
      vy: 100,
    });
    expect(state.clouds).toMatchObject([{ x: 50, y: 72, width: 34 }]);
    expect(kinds(state)).toEqual(["fall"]);
  });

  it("NH-20: the last fall ends the game, and only the effects go on", () => {
    const state = tick(inSky({ y: 42.5, hearts: 1 }));
    expect(state).toMatchObject({ hearts: 0, status: "over" });
    const later = tick(state, 800);
    expect(later.effects).toEqual([]);
    expect(later.y).toBe(state.y);
  });

  it("NH-20: reaching the moon wins", () => {
    const state = tick(inSky({ y: HOP_GOAL - 1, vy: 100 }));
    expect(state).toMatchObject({ status: "won", height: HOP_GOAL });
  });
});
