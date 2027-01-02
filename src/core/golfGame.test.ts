import { describe, expect, it } from "vitest";
import { GOLF_HEIGHT, GOLF_HOLES, GOLF_WIDTH } from "./golfCourse";
import {
  BALL_RADIUS,
  COURSE_PAR,
  GENTLE_GOLF,
  MAX_STROKES,
  NORMAL_GOLF,
  createGolfGame,
  hitBall,
  holeOf,
  holePoints,
  millTips,
  moverBox,
  tickGolf,
  totalStrokes,
  type GolfState,
} from "./golfGame";

const DOWN = Math.PI;

/** A ball lying on a hole, counted from 1. */
function onHole(number: number, changes: Partial<GolfState> = {}): GolfState {
  const { tee } = holeOf({ number });
  return { ...createGolfGame(), number, ball: tee, lie: tee, ...changes };
}

function tick(state: GolfState, ms: number): GolfState {
  let next = state;
  for (let passed = 0; passed < ms; passed += 20) {
    next = tickGolf(next, 20, NORMAL_GOLF);
  }
  return next;
}

/** Lets the ball roll until it lies still or something happens to it. */
function rollOut(state: GolfState): { state: GolfState; kinds: string[] } {
  let next = state;
  const kinds = new Map<number, string>();
  while (next.status === "rolling") {
    next = tickGolf(next, 20, NORMAL_GOLF);
    next.effects.forEach(({ id, kind }) => kinds.set(id, kind));
  }
  return { state: next, kinds: [...kinds.values()] };
}

describe("hitting", () => {
  it("NH-20: counts a stroke and rolls in the chosen direction until it stops", () => {
    const hit = hitBall(onHole(1), Math.PI / 2, 0.2);
    expect(hit).toMatchObject({ status: "rolling", strokes: 1 });
    expect(hitBall(hit, 0, 1)).toBe(hit);
    const { state } = rollOut(hit);
    expect(state.status).toBe("aiming");
    expect(state.ball.x).toBeGreaterThan(55);
    expect(state.ball.y).toBeCloseTo(hit.ball.y);
  });

  it("NH-20: more power goes further, within limits", () => {
    const reach = (power: number) =>
      tick(hitBall(onHole(1), 0.9, power), 200).ball.x;
    expect(reach(0.6)).toBeGreaterThan(reach(0.2));
    expect(reach(5)).toBe(reach(1));
    expect(reach(-1)).toBe(reach(0));
  });

  it("NH-20: never leaves the hole, however hard and wherever it is hit", () => {
    for (let number = 1; number <= GOLF_HOLES.length; number += 1) {
      for (let angle = 0; angle < 2 * Math.PI; angle += 0.37) {
        let state = hitBall(onHole(number), angle, 1);
        let passed = 0;
        while (state.status === "rolling") {
          state = tickGolf(state, 50, NORMAL_GOLF);
          passed += 50;
          expect(state.ball.x).toBeGreaterThanOrEqual(BALL_RADIUS - 0.01);
          expect(state.ball.x).toBeLessThanOrEqual(
            GOLF_WIDTH - BALL_RADIUS + 0.01,
          );
          expect(state.ball.y).toBeGreaterThanOrEqual(BALL_RADIUS - 0.01);
          expect(state.ball.y).toBeLessThanOrEqual(
            GOLF_HEIGHT - BALL_RADIUS + 0.01,
          );
        }
        // Whatever happens, the player does not have to wait for long.
        expect(passed).toBeLessThan(10_000);
      }
    }
  });
});

describe("obstacles", () => {
  it("NH-20: bounces off a wall", () => {
    const { state, kinds } = rollOut(hitBall(onHole(1), 0, 0.9));
    expect(kinds).toContain("wall");
    expect(state.ball.y).toBeGreaterThan(68);
  });

  it("NH-20: a bumper throws even a slow ball back", () => {
    const slow = onHole(5, {
      status: "rolling",
      strokes: 1,
      ball: { x: 50, y: 74 },
      velocity: { x: 0, y: -20 },
    });
    const after = tick(slow, 100);
    expect(after.effects.map(({ kind }) => kind)).toContain("bumper");
    expect(after.velocity.y).toBeGreaterThan(50);
  });

  it("NH-20: sand stops the ball sooner", () => {
    const roll = (x: number) =>
      tick(
        onHole(1, {
          status: "rolling",
          strokes: 1,
          ball: { x, y: 45 },
          velocity: { x: 0, y: -40 },
        }),
        100,
      ).velocity.y;
    expect(Math.abs(roll(14))).toBeLessThan(Math.abs(roll(30)));
  });

  it("NH-20: the pond swallows the ball, which goes back to where it was hit", () => {
    const { state, kinds } = rollOut(hitBall(onHole(3), 0, 0.6));
    expect(kinds).toContain("splash");
    expect(state.status).toBe("pausing");
    const back = tick(state, 1600);
    expect(back).toMatchObject({
      status: "aiming",
      ball: holeOf({ number: 3 }).tee,
      strokes: 1,
      card: [],
    });
  });

  it("NH-20: a strip pushes the ball through the gap, even one that had stopped", () => {
    const state = tick(
      onHole(4, {
        status: "rolling",
        strokes: 1,
        ball: { x: 80, y: 76 },
        velocity: { x: 1, y: 0 },
      }),
      400,
    );
    expect(state.ball.y).toBeLessThan(66);
  });

  it("NH-20: the windmill and the blocks move, more slowly with reduced motion", () => {
    const [mill] = holeOf({ number: 2 }).mills;
    const [mover] = holeOf({ number: 5 }).movers;
    if (mill === undefined || mover === undefined) {
      throw new Error("the machines are missing");
    }
    expect(millTips(mill, 0)).toHaveLength(4);
    expect(millTips(mill, 500)).not.toEqual(millTips(mill, 0));
    expect(moverBox(mover, 0).x).toBe(mover.x);
    expect(moverBox(mover, mover.periodMs / 2).x).toBeCloseTo(
      mover.x + mover.distance,
    );
    expect(tickGolf(onHole(2), 100, GENTLE_GOLF).machineMs).toBeLessThan(
      tickGolf(onHole(2), 100, NORMAL_GOLF).machineMs,
    );
  });

  it("NH-20: a blade that reaches the ball pushes it away", () => {
    const state = tick(
      onHole(2, {
        status: "rolling",
        strokes: 1,
        ball: { x: 50, y: 65 },
        velocity: { x: 0, y: 5 },
      }),
      100,
    );
    expect(Math.hypot(state.ball.x - 50, state.ball.y - 65)).toBeGreaterThan(3);
  });
});

describe("the cup", () => {
  const nearCup = (velocity: number, strokes: number, number = 1) => {
    const { cup } = holeOf({ number });
    return onHole(number, {
      status: "rolling",
      strokes,
      ball: { x: cup.x, y: cup.y + 10 },
      velocity: { x: 0, y: -velocity },
    });
  };

  it("NH-20: catches the ball, gives points and goes on to the next hole", () => {
    const { state, kinds } = rollOut(nearCup(40, 2));
    expect(kinds).toContain("cup");
    expect(state).toMatchObject({
      status: "pausing",
      card: [2],
      score: 250,
      ball: holeOf({ number: 1 }).cup,
    });
    expect(tick(state, 1600)).toMatchObject({
      number: 2,
      status: "aiming",
      strokes: 0,
      ball: holeOf({ number: 2 }).tee,
      score: 250,
    });
  });

  it("NH-20: a ball that is much too fast rolls over it", () => {
    const state = tick(nearCup(160, 1), 100);
    expect(state.status).toBe("rolling");
    expect(state.ball.y).toBeLessThan(holeOf({ number: 1 }).cup.y);
  });

  it("NH-20: fewer strokes are worth more, and every cup is worth something", () => {
    expect([1, 2, 3, 6, 7].map(holePoints)).toEqual([300, 250, 200, 50, 50]);
  });

  it("NH-20: after the last stroke the hole is over, without points", () => {
    const last = onHole(1, { strokes: MAX_STROKES - 1 });
    const { state, kinds } = rollOut(hitBall(last, DOWN, 0));
    expect(kinds).toContain("moveOn");
    expect(state).toMatchObject({ card: [MAX_STROKES], score: 0 });
    expect(tick(state, 1600).number).toBe(2);
  });

  it("NH-20: a splash with the last stroke ends the hole too", () => {
    const wet = onHole(3, { strokes: MAX_STROKES, status: "pausing" });
    expect(tick(wet, 1600).card).toEqual([MAX_STROKES]);
  });

  it("NH-20: the last hole ends the round", () => {
    const { state } = rollOut({
      ...nearCup(40, 3, GOLF_HOLES.length),
      card: [2, 2, 3, 3],
    });
    const over = tick(state, 1600);
    expect(over.status).toBe("over");
    expect(totalStrokes(over)).toBe(COURSE_PAR);
  });
});

describe("the course", () => {
  it("NH-20: every hole can be finished within par by someone", () => {
    for (let number = 1; number <= GOLF_HOLES.length; number += 1) {
      // Many strokes from the tee; the best place is where the next round of tries starts.
      const { cup, par } = holeOf({ number });
      let balls = [onHole(number)];
      let isDone = false;
      for (let stroke = 0; stroke < par && !isDone; stroke += 1) {
        const results = balls.flatMap((from) =>
          Array.from(
            { length: 360 },
            (_, index) =>
              rollOut(
                hitBall(
                  from,
                  ((index % 60) / 60) * 2 * Math.PI,
                  0.25 + Math.floor(index / 60) * 0.15,
                ),
              ).state,
          ),
        );
        isDone = results.some(({ card }) => card.length > 0);
        balls = results
          .filter(({ status }) => status === "aiming")
          .sort(
            (a, b) =>
              Math.hypot(a.ball.x - cup.x, a.ball.y - cup.y) -
              Math.hypot(b.ball.x - cup.x, b.ball.y - cup.y),
          )
          .slice(0, 3);
      }
      expect(isDone, `hole ${String(number)}`).toBe(true);
    }
  });
});
