import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { App } from "../src/App";
import {
  NORMAL_GOLF,
  createGolfGame,
  hitBall,
  tickGolf,
} from "../src/core/golfGame";
import { loadGameScores } from "../src/storage/gameScoresStore";
import { GAME_UNLOCK_KEY } from "../src/storage/gameUnlockStore";
import { loadTriedGames, saveTriedGame } from "../src/storage/triedGamesStore";
import { deleteAppDatabase } from "./factories";
import {
  FRAME_MS,
  advance,
  grantPlay,
  playFrames,
  reduceMotion,
  seedOneWord,
  startGame,
  stubFrames,
} from "./gameHelpers";

afterEach(async () => {
  vi.useRealTimers();
  localStorage.clear();
  await deleteAppDatabase();
});

async function openHub(language: "en" | "sv" = "en") {
  window.location.hash = "#/games";
  await seedOneWord(language);
  render(<App />);
  await screen.findByRole("heading", {
    level: 1,
    name: language === "sv" ? "Spel" : "Games",
  });
}

/** Opens a game as its free try; `random` decides everything left to chance. */
async function openGame(
  game: "tower" | "dragon" | "four" | "hop" | "bubble" | "ice" | "golf",
  random = 0,
) {
  stubFrames();
  vi.spyOn(Math, "random").mockReturnValue(random);
  window.location.hash = `#/games/${game}`;
  await seedOneWord();
  render(<App />);
}

describe("games page", () => {
  it("NH-20: new games can be tried for free while the games are locked", async () => {
    await openHub();

    expect(screen.getAllByRole("link", { name: "Try it free" })).toHaveLength(
      7,
    );
    expect(screen.getByText(/try each new game once for free/)).toBeVisible();
    expect(screen.getByTestId("game-tower")).toHaveTextContent("New");
    expect(screen.getByTestId("game-memory")).toHaveClass("game-card-locked");
  });

  it("NH-20: a tried game is locked like the others, and the notice leaves with the last one", async () => {
    for (const game of [
      "tower",
      "dragon",
      "four",
      "hop",
      "bubble",
      "ice",
      "golf",
    ] as const) {
      saveTriedGame(game);
    }
    await openHub();

    expect(screen.getByTestId("game-tower")).toHaveClass("game-card-locked");
    expect(screen.queryByText(/once for free/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Surprise me!" })).toBeNull();
  });

  it("NH-20: groups the games by kind", async () => {
    await openHub("sv");

    for (const name of [
      "Fart och fläng",
      "Sikta och pricka",
      "Klura och tänk",
    ]) {
      expect(screen.getByRole("list", { name })).toBeVisible();
    }
  });

  it("NH-20: the surprise opens a game that can be played", async () => {
    await openHub();
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    await userEvent.click(screen.getByRole("button", { name: "Surprise me!" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Mini golf" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Start" })).toBeVisible();
  });
});

describe("free try", () => {
  it("NH-20: uses up the try but never the earned play", async () => {
    grantPlay();
    await openGame("tower");
    expect(await screen.findByText(/first try is free/)).toBeVisible();
    await startGame();

    expect(loadTriedGames()).toEqual(["tower"]);
    expect(localStorage.getItem(GAME_UNLOCK_KEY)).not.toBeNull();
  });

  it("NH-20: afterwards the game needs an earned play", async () => {
    saveTriedGame("tower");
    await openGame("tower");
    expect(
      await screen.findByText("This game is locked right now."),
    ).toBeVisible();
  });
});

describe.each([
  "tower",
  "dragon",
  "four",
  "hop",
  "bubble",
  "ice",
  "golf",
] as const)("%s", (game) => {
  it("FR-BP-11: has no accessibility violations before and while playing", async () => {
    await openGame(game);
    await screen.findByRole("button", { name: "Start" });
    expect(await axe(document.body)).toHaveNoViolations();
    await startGame();
    vi.useRealTimers();
    expect(await axe(document.body)).toHaveNoViolations();
  });
});

describe("tower stack", () => {
  /** Starts the game; the first frame only starts its clock. */
  async function playTower() {
    await openGame("tower");
    await startGame();
    playFrames(FRAME_MS);
    return screen.getByRole("button", { name: "Drop the block" });
  }

  it("NH-20: a well-timed key press lands a perfect block", async () => {
    const field = await playTower();
    expect(field).toHaveFocus();

    // The block swings in from the left and is over the tower after 0.9 s.
    playFrames(900);
    fireEvent.click(field);

    expect(screen.getByText("Perfect! +20")).toBeVisible();
    expect(screen.getByText("Floor 1 of 30")).toBeVisible();
    playFrames(850);
    fireEvent.click(field);
    expect(screen.getByText("Perfect x2! +25")).toBeVisible();
  });

  it("NH-20: a tap drops one block, not two, and a held key none", async () => {
    const field = await playTower();
    playFrames(700);
    fireEvent.pointerDown(field);
    fireEvent.click(field, { detail: 1 });
    expect(screen.getByText("Floor 1 of 30")).toBeVisible();
    expect(screen.getByText("Score: 10")).toBeVisible();

    expect(fireEvent.keyDown(field, { key: " ", repeat: true })).toBe(false);
    expect(fireEvent.keyDown(field, { key: " " })).toBe(true);
  });

  it("NH-20: three misses end the game and the best result is saved", async () => {
    const field = await playTower();
    playFrames(900);
    fireEvent.click(field);
    for (let miss = 0; miss < 3; miss += 1) {
      fireEvent.click(field);
    }
    expect(screen.getByText("Out of hearts!")).toBeVisible();
    fireEvent.click(field);
    advance(1600);

    expect(
      screen.getByRole("heading", { name: "Game over! Floors built: 1" }),
    ).toHaveFocus();
    expect(loadGameScores()).toEqual({ tower: 20 });
  });

  it("NH-20: reaching space wins three stars", async () => {
    reduceMotion();
    const field = await playTower();
    for (let floor = 0; floor < 30; floor += 1) {
      // 40 units to the middle at a constant 30 units a second.
      playFrames(1350);
      fireEvent.click(field);
    }
    expect(screen.getByText("You reached space!")).toBeVisible();
    advance(1600);
    expect(
      screen.getByRole("heading", {
        name: "You reached space with 30 floors!",
      }),
    ).toBeVisible();
    expect(screen.getByRole("img", { name: "3 of 3 stars" })).toBeVisible();
  });
});

describe("hungry dragon", () => {
  async function playDragon() {
    await openGame("dragon");
    await startGame();
    playFrames(FRAME_MS);
    return screen.getByRole("application");
  }

  const headPosition = () =>
    document.querySelector<HTMLElement>('[data-kind="head"]')?.style.transform;

  it("NH-20: waits for the first direction, then eats its way to the treat", async () => {
    const field = await playDragon();
    expect(field).toHaveFocus();
    expect(screen.getByText("Pick a direction!")).toBeVisible();
    playFrames(3000);
    expect(headPosition()).toContain("translate(600%, 600%)");

    // The treat is in the top left corner: six up, six left.
    fireEvent.keyDown(field, { key: "ArrowUp" });
    playFrames(6 * 240);
    fireEvent.keyDown(field, { key: "ArrowLeft" });
    playFrames(6 * 240);

    expect(screen.getByText("Treats: 1 of 30")).toBeVisible();
    expect(screen.getByText("Score: 10")).toBeVisible();
  });

  it("NH-20: can be steered by swiping and with the arrow buttons", async () => {
    const field = await playDragon();
    // A finger that is not down does not steer.
    fireEvent.pointerMove(field, { clientX: 0, clientY: 200 });
    fireEvent.pointerDown(field, { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(field, { clientX: 100, clientY: 110 });
    expect(screen.getByText("Pick a direction!")).toBeVisible();
    fireEvent.pointerMove(field, { clientX: 102, clientY: 130 });
    playFrames(250);
    expect(headPosition()).toMatch(/^translate\(600%, 6\d\d/);
    fireEvent.pointerMove(field, { clientX: 140, clientY: 132 });
    playFrames(500);
    fireEvent.pointerUp(field);
    expect(screen.queryByText("Pick a direction!")).toBeNull();

    const column = () =>
      Number(/translate\((\d+)/.exec(headPosition() ?? "")?.[1]);
    expect(column()).toBeGreaterThan(600);
    const before = headPosition();
    fireEvent.pointerDown(screen.getByRole("button", { name: "Up" }));
    playFrames(500);
    fireEvent.click(screen.getByRole("button", { name: "Left" }));
    playFrames(1000);
    expect(headPosition()).not.toBe(before);
    expect(column()).toBeLessThan(700);
  });

  it("NH-20: with reduced motion it moves cell by cell", async () => {
    reduceMotion();
    const field = await playDragon();
    fireEvent.keyDown(field, { key: "ArrowUp" });
    for (let frame = 0; frame < 20; frame += 1) {
      playFrames(FRAME_MS);
      expect(headPosition()).toMatch(/^translate\(600%, \d00%\)/);
    }
  });

  it("NH-20: gets faster with rocks, and the third crash ends the game", async () => {
    const field = await playDragon();
    const crash = () => {
      fireEvent.keyDown(field, { key: "ArrowUp" });
      playFrames(6 * 240);
      fireEvent.keyDown(field, { key: "ArrowLeft" });
      // Every treat lands in the top row, until a rock does too.
      playFrames(30_000);
    };
    crash();
    expect(screen.getByText("Ouch! Pick a direction!")).toBeVisible();
    expect(screen.getByText("Lives: ❤️❤️")).toBeVisible();
    crash();
    crash();
    expect(screen.getByText("Out of hearts!")).toBeVisible();
    advance(1600);

    expect(
      screen.getByRole("heading", { name: /^Game over! Treats eaten: \d+/ }),
    ).toHaveFocus();
    expect(loadGameScores().dragon).toBeGreaterThan(0);
  });
});

describe("four in a row", () => {
  const column = (number: number) =>
    screen.getByRole("button", {
      name: new RegExp(`^Column ${String(number)}:`),
    });

  /** The player drops a disc and the rival answers; with `random` 0 it always picks column 4. */
  function takeTurn(number: number) {
    fireEvent.click(column(number));
    advance(1000);
  }

  it("NH-20: the rival answers after thinking, and the columns tell who is where", async () => {
    await openGame("four");
    await startGame();
    expect(column(4)).toHaveFocus();
    expect(screen.getByText("Your turn! Pick a column.")).toBeVisible();

    fireEvent.click(column(1));
    expect(screen.getByText("Hmm, let me think…")).toBeVisible();
    // Not the player's turn, so this must not count.
    fireEvent.click(column(2));
    expect(column(2)).toHaveAccessibleName("Column 2: empty");
    advance(1000);

    expect(screen.getByText("I picked column 4. Your turn!")).toBeVisible();
    expect(column(1)).toHaveAccessibleName("Column 1: you");
    expect(column(4)).toHaveAccessibleName("Column 4: Pyro");
  });

  it("NH-20: can be played with the arrow keys and the number keys", async () => {
    await openGame("four");
    await startGame();
    fireEvent.keyDown(column(4), { key: "ArrowRight" });
    expect(column(5)).toHaveFocus();
    fireEvent.keyDown(column(5), { key: "ArrowLeft" });
    expect(column(4)).toHaveFocus();

    fireEvent.keyDown(column(4), { key: "7" });
    expect(column(7)).toHaveFocus();
    expect(column(7)).toHaveAccessibleName("Column 7: you");
    fireEvent.keyDown(column(7), { key: "ArrowRight" });
    expect(column(1)).toHaveFocus();
  });

  it("NH-20: the best of three rounds wins the match", async () => {
    await openGame("four");
    await startGame();
    for (let turn = 0; turn < 4; turn += 1) {
      takeTurn(1);
    }
    expect(screen.getByText("Wow, you got four in a row!")).toBeVisible();
    expect(screen.getByText("You 1 – 0 Pyro")).toBeVisible();
    expect(document.querySelectorAll('[data-win="true"]')).toHaveLength(4);
    const next = screen.getByRole("button", { name: "Next round" });
    expect(next).toHaveFocus();

    // The rival begins the second round and gets its four first.
    fireEvent.click(next);
    advance(1000);
    for (let turn = 0; turn < 3; turn += 1) {
      takeTurn(1);
    }
    expect(screen.getByText("Ha, four in a row for me!")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Next round" }));
    for (let turn = 0; turn < 4; turn += 1) {
      takeTurn(1);
    }
    advance(2400);
    expect(
      screen.getByRole("heading", { name: "You beat Pyro!" }),
    ).toHaveFocus();
    expect(screen.getByText("You 2 – 1 Pyro")).toBeVisible();
    expect(loadGameScores()).toEqual({ four: 550 });
  });

  it("NH-20: the level can be chosen", async () => {
    await openGame("four", 0.3);
    fireEvent.click(await screen.findByRole("radio", { name: /Hard/ }));
    await startGame();
    // With this roll a careless rival would leave the column to the player.
    for (let turn = 0; turn < 4; turn += 1) {
      takeTurn(1);
    }
    expect(column(1)).toHaveAccessibleName(/Twinkle/);
    expect(screen.queryByText("Wow, you got four in a row!")).toBeNull();
  });
});

/** jsdom lays nothing out, so the field gets a size that makes one unit one pixel. */
function giveSize(field: HTMLElement, width: number, height: number) {
  vi.spyOn(field, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, width, height),
  );
}

describe("sky hop", () => {
  async function playHop() {
    // 0.5 puts every cloud straight above the last one, with nothing on it.
    await openGame("hop", 0.5);
    await startGame();
    playFrames(FRAME_MS);
    const field = screen.getByRole("application");
    giveSize(field, 100, 120);
    return field;
  }

  const playerX = () => {
    const place = document
      .querySelector(".hop-player")
      ?.parentElement?.getAttribute("transform");
    return Number(/translate\(([-\d.]+)/.exec(place ?? "")?.[1]);
  };

  it("NH-20: bounces by itself from cloud to cloud", async () => {
    const field = await playHop();
    expect(field).toHaveFocus();
    playFrames(5000);
    const height = /Height: (\d+)\/2000 m/.exec(
      field.parentElement?.textContent ?? "",
    );
    expect(Number(height?.[1])).toBeGreaterThan(80);
    expect(screen.getByText("Lives: ❤️❤️❤️")).toBeVisible();
  });

  it("NH-20: a held arrow key steers until it is released", async () => {
    const field = await playHop();
    fireEvent.keyDown(field, { key: "ArrowLeft" });
    playFrames(300);
    expect(playerX()).toBeLessThan(45);
    // Letting go of another key changes nothing.
    fireEvent.keyUp(field, { key: "ArrowRight" });
    const before = playerX();
    playFrames(100);
    expect(playerX()).toBeLessThan(before);
    fireEvent.keyUp(field, { key: "ArrowLeft" });
    playFrames(300);
    const stopped = playerX();
    playFrames(200);
    expect(playerX()).toBeCloseTo(stopped);
  });

  it("NH-20: follows a mouse, and a finger only while it touches", async () => {
    const field = await playHop();
    fireEvent.pointerMove(field, { pointerType: "mouse", clientX: 80 });
    playFrames(900);
    expect(Math.abs(playerX() - 80)).toBeLessThan(4);

    fireEvent.pointerMove(field, {
      pointerType: "touch",
      clientX: 20,
      buttons: 0,
    });
    playFrames(200);
    expect(playerX()).toBeGreaterThan(70);
    fireEvent.pointerDown(field, { pointerType: "touch", clientX: 20 });
    playFrames(200);
    fireEvent.pointerUp(field, { pointerType: "touch" });
    playFrames(400);
    expect(playerX()).toBeLessThan(75);
    expect(playerX()).toBeGreaterThan(30);
  });

  it("NH-20: three falls end the game", async () => {
    const field = await playHop();
    // Up a little first, so there is something to fall from.
    playFrames(4000);
    for (let fall = 0; fall < 3; fall += 1) {
      fireEvent.pointerDown(field, { pointerType: "mouse", clientX: 3 });
      let waited = 0;
      const hearts = "❤️".repeat(3 - fall);
      while (
        screen.queryByText(`Lives: ${hearts}`) !== null &&
        waited < 20_000
      ) {
        playFrames(500);
        waited += 500;
      }
      if (fall === 0) {
        expect(screen.getByText("Oops! Up you go again!")).toBeVisible();
      }
    }
    expect(screen.getByText("Out of hearts!")).toBeVisible();
    advance(1600);
    expect(
      screen.getByRole("heading", {
        name: /^Game over! You got \d+ metres up/,
      }),
    ).toHaveFocus();
    expect(loadGameScores().hop).toBeGreaterThan(50);
  });

  it("NH-20: reaching the moon wins three stars", async () => {
    await playHop();
    for (let waited = 0; waited < 400_000; waited += 10_000) {
      if (screen.queryByText("You reached the moon!") !== null) {
        break;
      }
      playFrames(10_000);
    }
    expect(screen.getByText("You reached the moon!")).toBeVisible();
    advance(1600);
    expect(screen.getByRole("img", { name: "3 of 3 stars" })).toBeVisible();
  });
});

describe("bubble pop", () => {
  async function playBubble(random: number) {
    await openGame("bubble", random);
    await startGame();
    playFrames(FRAME_MS);
    const field = screen.getByRole("application");
    giveSize(field, 100, 130);
    return field;
  }

  const cannon = () =>
    [...document.querySelectorAll(".bubble-area g[transform*=rotate]")]
      .map((part) =>
        /translate\(50 119\) rotate\(([-\d.]+)\)/.exec(
          part.getAttribute("transform") ?? "",
        ),
      )
      .find((match) => match !== null)?.[1];

  it("NH-20: one colour everywhere means one shot a board, and all three boards win", async () => {
    const field = await playBubble(0);
    expect(field).toHaveFocus();
    fireEvent.keyDown(field, { key: " " });
    expect(screen.getByText("Bubbles: 29")).toBeVisible();
    playFrames(600);
    expect(screen.getByText("Board 2 of 3")).toBeVisible();
    expect(screen.getByText("Board empty! +18 bubbles")).toBeVisible();

    fireEvent.keyDown(field, { key: "ArrowUp" });
    playFrames(900);
    fireEvent.keyDown(field, { key: "Enter" });
    playFrames(600);
    expect(screen.getByText("All boards empty!")).toBeVisible();
    advance(1600);
    expect(
      screen.getByRole("heading", { name: "You emptied all 3 boards!" }),
    ).toHaveFocus();
    expect(screen.getByRole("img", { name: "3 of 3 stars" })).toBeVisible();
  });

  it("NH-20: the arrow keys turn the cannon while they are held", async () => {
    const field = await playBubble(0);
    fireEvent.keyDown(field, { key: "ArrowRight" });
    fireEvent.keyDown(field, { key: "ArrowRight", repeat: true });
    playFrames(500);
    fireEvent.keyUp(field, { key: "ArrowRight" });
    const turned = Number(cannon());
    expect(turned).toBeGreaterThan(20);
    playFrames(500);
    expect(Number(cannon())).toBeCloseTo(turned);
    // Other keys keep working in the browser.
    expect(fireEvent.keyDown(field, { key: "Tab" })).toBe(true);
  });

  it("NH-20: the pointer aims, letting go shoots, and a tap by the cannon swaps", async () => {
    const field = await playBubble(0);
    fireEvent.pointerMove(field, { clientX: 100, clientY: 69 });
    expect(Number(cannon())).toBeCloseTo(45);
    fireEvent.pointerUp(field, { clientX: 72, clientY: 122 });
    expect(screen.getByText("Bubbles: 30")).toBeVisible();
    fireEvent.pointerDown(field, { clientX: 50, clientY: 20 });
    fireEvent.pointerUp(field, { clientX: 50, clientY: 20 });
    expect(screen.getByText("Bubbles: 29")).toBeVisible();
    // The next one has to wait for this one to land.
    fireEvent.pointerUp(field, { clientX: 50, clientY: 20 });
    expect(screen.getByText("Bubbles: 29")).toBeVisible();
  });

  it("NH-20: the swap button and S change the loaded bubble and keep the focus on the field", async () => {
    await openGame("bubble");
    await startGame();
    const colours = () =>
      [...document.querySelectorAll(".bubble-area > svg > g")]
        .slice(-2)
        .map((bubble) => bubble.querySelector("circle")?.getAttribute("fill"));
    const field = screen.getByRole("application");
    fireEvent.click(screen.getByRole("button", { name: "Swap bubble" }));
    expect(field).toHaveFocus();
    fireEvent.keyDown(field, { key: "s" });
    expect(colours()).toHaveLength(2);
    expect(screen.getByText("Bubbles: 30")).toBeVisible();
  });

  it("NH-20: running out of bubbles ends the game", async () => {
    const field = await playBubble(0.5);
    // Colours that keep changing, always shot straight up.
    let roll = 0;
    vi.mocked(Math.random).mockImplementation(() => {
      roll = (roll + 0.37) % 1;
      return roll;
    });
    for (let shot = 0; shot < 90; shot += 1) {
      if (screen.queryByText("Out of bubbles!") !== null) {
        break;
      }
      fireEvent.keyDown(field, { key: " " });
      playFrames(900);
    }
    expect(screen.getByText("Out of bubbles!")).toBeVisible();
    advance(1600);
    expect(
      screen.getByRole("heading", { name: /^Game over! Boards emptied: \d/ }),
    ).toHaveFocus();
    expect(loadGameScores().bubble).toBeGreaterThan(0);
  });
});

describe("ice slide", () => {
  /** With `random` 0 no pond turns out well, so the simple one is used: right, then up. */
  async function playIce() {
    await openGame("ice");
    await startGame();
    return screen.getByRole("application");
  }

  const playerPlace = () =>
    document.querySelector<HTMLElement>(".ice-player")?.style.transform;

  it("NH-20: a slide goes on until something stops it, and picks up the fish", async () => {
    const field = await playIce();
    expect(field).toHaveFocus();
    expect(screen.getByText("Moves: 0 (best: 2)")).toBeVisible();
    fireEvent.keyDown(field, { key: "ArrowRight" });

    expect(playerPlace()).toBe("translate(70px, 70px)");
    expect(screen.getByText("Moves: 1 (best: 2)")).toBeVisible();
    expect(document.querySelector(".ice-fish")).not.toBeNull();
    advance(600);
    expect(document.querySelector(".ice-fish")).toBeNull();
    // Against the edge nothing happens.
    fireEvent.keyDown(field, { key: "ArrowRight" });
    expect(screen.getByText("Moves: 1 (best: 2)")).toBeVisible();
  });

  it("NH-20: the next move can be entered ahead, and the shortest way is praised", async () => {
    const field = await playIce();
    fireEvent.keyDown(field, { key: "ArrowRight" });
    fireEvent.keyDown(field, { key: "ArrowUp" });
    expect(screen.getByText("Moves: 1 (best: 2)")).toBeVisible();
    advance(600);
    expect(screen.getByText("Moves: 2 (best: 2)")).toBeVisible();
    advance(600);
    expect(screen.getByText("Perfect! No way is shorter!")).toBeVisible();
    // Nothing moves while the igloo is celebrated.
    fireEvent.keyDown(field, { key: "ArrowLeft" });
    advance(1400);
    expect(screen.getByText("Puzzle 2 of 6")).toBeVisible();
    expect(screen.getByText("Moves: 0 (best: 2)")).toBeVisible();
  });

  it("NH-20: can be swiped and steered with buttons, and started over", async () => {
    const field = await playIce();
    fireEvent.pointerDown(field, { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(field, { clientX: 100, clientY: 60 });
    fireEvent.pointerUp(field);
    advance(600);
    expect(playerPlace()).toBe("translate(0px, 0px)");
    fireEvent.pointerDown(screen.getByRole("button", { name: "Right" }));
    advance(600);
    expect(playerPlace()).toBe("translate(20px, 0px)");

    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect(playerPlace()).toBe("translate(0px, 70px)");
    expect(field).toHaveFocus();
    fireEvent.keyDown(field, { key: "ArrowUp" });
    advance(600);
    fireEvent.keyDown(field, { key: "r" });
    expect(playerPlace()).toBe("translate(0px, 70px)");
  });

  it("NH-20: hints lead through all six puzzles to the result", async () => {
    const field = await playIce();
    fireEvent.click(screen.getByRole("button", { name: "Hint" }));
    expect(screen.getByText("Try sliding right!")).toBeVisible();
    for (let puzzle = 1; puzzle <= 6; puzzle += 1) {
      expect(screen.getByText(`Puzzle ${String(puzzle)} of 6`)).toBeVisible();
      fireEvent.keyDown(field, { key: "h" });
      fireEvent.keyDown(field, { key: "ArrowRight" });
      advance(600);
      fireEvent.keyDown(field, { key: "h" });
      expect(screen.getByText("Try sliding up!")).toBeVisible();
      fireEvent.keyDown(field, { key: "ArrowUp" });
      advance(600);
      expect(screen.getByText("You made it!")).toBeVisible();
      advance(1400);
    }
    expect(
      screen.getByRole("heading", { name: "You solved all 6 puzzles!" }),
    ).toHaveFocus();
    expect(screen.getByText(/0 perfect puzzles, 6 fish/)).toBeVisible();
    expect(loadGameScores()).toEqual({ ice: 6 * 150 });
  });
});

describe("mini golf", () => {
  async function playGolf() {
    await openGame("golf");
    await startGame();
    playFrames(FRAME_MS);
    const field = screen.getByRole("application");
    giveSize(field, 100, 130);
    // jsdom has no pointer capture.
    field.setPointerCapture = vi.fn();
    return field;
  }

  const ball = () => {
    const circle = document.querySelector(".golf-ball");
    return {
      x: Number(circle?.getAttribute("cx")),
      y: Number(circle?.getAttribute("cy")),
    };
  };

  it("NH-20: pulling back and letting go hits the ball the other way", async () => {
    const field = await playGolf();
    expect(field).toHaveFocus();
    expect(screen.getByText("Hole 1/5, par 2")).toBeVisible();
    fireEvent.pointerDown(field, { clientX: 50, clientY: 90 });
    fireEvent.pointerMove(field, { clientX: 30, clientY: 110 });
    expect(
      screen.getByText("Power 63 percent, 45 degrees"),
    ).toBeInTheDocument();
    fireEvent.pointerUp(field, { clientX: 30, clientY: 110 });
    playFrames(200);

    expect(ball().x).toBeGreaterThan(55);
    expect(ball().y).toBeLessThan(110);
    expect(screen.getByText("Strokes: 1/7")).toBeVisible();
    // A second stroke has to wait until the ball lies still.
    fireEvent.keyDown(field, { key: " " });
    expect(screen.getByText("Strokes: 1/7")).toBeVisible();
    playFrames(6000);
    fireEvent.keyDown(field, { key: "Enter" });
    expect(screen.getByText("Strokes: 2/7")).toBeVisible();
  });

  it("NH-20: a tap, a cancelled pull and a mouse passing by do not hit", async () => {
    const field = await playGolf();
    fireEvent.pointerMove(field, { clientX: 10, clientY: 10 });
    fireEvent.pointerDown(field, { clientX: 50, clientY: 90 });
    fireEvent.pointerUp(field, { clientX: 51, clientY: 91 });
    fireEvent.pointerDown(field, { clientX: 50, clientY: 90 });
    fireEvent.pointerCancel(field);
    fireEvent.pointerUp(field, { clientX: 20, clientY: 120 });
    expect(screen.getByText("Strokes: 0/7")).toBeVisible();
  });

  it("NH-20: the arrow keys choose direction and power", async () => {
    const field = await playGolf();
    fireEvent.keyDown(field, { key: "ArrowRight" });
    fireEvent.keyDown(field, { key: "ArrowRight" });
    fireEvent.keyDown(field, { key: "ArrowLeft" });
    fireEvent.keyDown(field, { key: "ArrowUp" });
    fireEvent.keyDown(field, { key: "ArrowUp" });
    fireEvent.keyDown(field, { key: "ArrowDown" });
    expect(screen.getByText("Power 55 percent, 3 degrees")).toBeInTheDocument();
    expect(fireEvent.keyDown(field, { key: "Tab" })).toBe(true);
  });

  /** Tries strokes on the first hole until one goes straight in. */
  function findAce() {
    for (let angle = -1; angle <= 1; angle += 0.01) {
      for (let power = 0.4; power <= 1; power += 0.05) {
        let state = hitBall(createGolfGame(), angle, power);
        while (state.status === "rolling") {
          state = tickGolf(state, FRAME_MS, NORMAL_GOLF);
        }
        if (state.card.length > 0) {
          return { angle, power };
        }
      }
    }
    throw new Error("no hole in one found");
  }

  it("NH-20: a hole in one is celebrated, and the next hole follows", async () => {
    const field = await playGolf();
    const { angle, power } = findAce();
    fireEvent.pointerDown(field, { clientX: 50, clientY: 60 });
    fireEvent.pointerUp(field, {
      clientX: 50 - Math.sin(angle) * power * 45,
      clientY: 60 + Math.cos(angle) * power * 45,
    });
    for (let waited = 0; waited < 9000; waited += FRAME_MS) {
      if (screen.queryByText("Hole in one!") !== null) {
        break;
      }
      playFrames(FRAME_MS);
    }
    expect(screen.getByText("Hole in one!")).toBeVisible();
    expect(screen.getByText("+300")).toBeInTheDocument();
    expect(screen.getByText("Score: 300")).toBeVisible();
    playFrames(1600);
    expect(screen.getByText("Hole 2/5, par 2")).toBeVisible();
  });

  it("NH-20: after seven strokes the game goes on, and five holes end the round", async () => {
    const field = await playGolf();
    for (let hole = 1; hole <= 5; hole += 1) {
      for (let stroke = 0; stroke < 7; stroke += 1) {
        // Straight down into the edge behind the tee, where there is no cup.
        fireEvent.pointerDown(field, { clientX: 50, clientY: 90 });
        fireEvent.pointerUp(field, { clientX: 50, clientY: 80 });
        playFrames(3000);
      }
      if (hole < 5) {
        expect(
          screen.getByText(new RegExp(`^Hole ${String(hole + 1)}/5`)),
        ).toBeVisible();
      }
    }
    expect(
      screen.getByRole("heading", { name: "Round finished in 35 strokes!" }),
    ).toHaveFocus();
    expect(screen.getByRole("img", { name: "1 of 3 stars" })).toBeVisible();
    // No points, so there is no best result to save.
    expect(loadGameScores()).toEqual({});
  });
});
