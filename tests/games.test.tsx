import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { App } from "../src/App";
import { loadGameScores, saveGameScore } from "../src/storage/gameScoresStore";
import { saveGoalRewardDate } from "../src/storage/goalRewardStore";
import { localDateKey } from "../src/core/activity";
import { GAME_UNLOCK_KEY } from "../src/storage/gameUnlockStore";
import { deleteAppDatabase, makeSettings } from "./factories";
import { seedDatabase, setWithPairs } from "./seed";

beforeEach(() => {
  window.location.hash = "#/games";
});

afterEach(async () => {
  vi.useRealTimers();
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  await deleteAppDatabase();
});

async function seedWords(words: [string, string][]) {
  const { set, pairs } = setWithPairs("Week 1", words);
  await seedDatabase({
    sets: [set],
    pairs,
    settings: makeSettings({ activeSetId: set.id, directionMode: "AtoB" }),
  });
}

async function seedOneWord(uiLanguage: "en" | "sv" = "en") {
  const { set, pairs } = setWithPairs("Week 1", [["hus", "house"]]);
  await seedDatabase({
    sets: [set],
    pairs,
    settings: makeSettings({
      activeSetId: set.id,
      directionMode: "AtoB",
      uiLanguage,
    }),
  });
}

function grantPlay() {
  localStorage.setItem(GAME_UNLOCK_KEY, JSON.stringify({ earnedAt: 1 }));
}

function reduceMotion() {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

/** Lets `ms` of fake time pass and applies everything that happens meanwhile. */
function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** How long each number of the 3-2-1-Go countdown is shown. */
const COUNTDOWN_STEP_MS = 700;

/**
 * Presses Start and skips the countdown. From here the game runs on a fake
 * clock, moved by {@link advance}, so no test depends on how fast the machine
 * is. Tests that go on with `userEvent` or `findBy` switch back to the real
 * clock first.
 */
async function startGame() {
  const start = await screen.findByRole("button", { name: "Start" });
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  fireEvent.click(start);
  // One step per number: each timer is set by the render before it.
  for (let step = 0; step < 4; step += 1) {
    advance(COUNTDOWN_STEP_MS);
  }
  expect(document.querySelector(".game-play")).not.toBeNull();
}

/** The mascot shown on a memory card, e.g. "Volt"; the art is identical for both cards of a pair. */
function pictureOf(card: HTMLElement) {
  return card.querySelector("img")?.getAttribute("src") ?? "";
}

const memoryCards = () => screen.getAllByRole("button", { name: /^Card \d+/ });

describe("games hub", () => {
  it("NH-11: shows all three games locked with the requirement", async () => {
    await seedOneWord();
    render(<App />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Games" }),
    ).toBeVisible();
    expect(screen.getByText(/Locked\. Answer every word/)).toBeVisible();
    for (const id of ["memory", "catch", "simon"]) {
      expect(screen.getByTestId(`game-${id}`)).toHaveClass("game-card-locked");
    }
    expect(screen.queryByRole("link", { name: "Play" })).toBeNull();
  });

  it("NH-11: shows Play links for every game while a play is saved", async () => {
    grantPlay();
    await seedOneWord();
    render(<App />);

    expect(await screen.findByText(/one play ready/)).toBeVisible();
    expect(screen.getAllByRole("link", { name: "Play" })).toHaveLength(3);
  });

  it("NH-11: is reachable from the main navigation and translated", async () => {
    window.location.hash = "#/";
    await seedOneWord("sv");
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("link", { name: "Spel" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Spel" }),
    ).toBeVisible();
    expect(screen.getByText(/^Låst\. Svara rätt/)).toBeVisible();
  });

  it("NH-11: shows the best result of the games played so far", async () => {
    saveGameScore("catch", 420);
    saveGameScore("memory-medium", 13);
    await seedOneWord();
    render(<App />);

    expect(await screen.findByTestId("game-catch")).toHaveTextContent(
      "Best: 420 points",
    );
    expect(screen.getByTestId("game-memory")).toHaveTextContent(
      "Best (Medium): 13 moves",
    );
    expect(screen.getByTestId("game-simon")).not.toHaveTextContent("Best");
  });

  it("FR-BP-11: has no accessibility violations", async () => {
    grantPlay();
    await seedOneWord();
    const { container } = render(<App />);
    await screen.findByText(/one play ready/);

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("earning a play", () => {
  const WORDS: [string, string][] = [
    ["hus", "house"],
    ["katt", "cat"],
    ["hund", "dog"],
    ["bil", "car"],
    ["bok", "book"],
  ];
  type User = ReturnType<typeof userEvent.setup>;

  async function startWriting(user: User, words = WORDS) {
    window.location.hash = "#/train/writing";
    await seedWords(words);
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Start" }));
  }

  const promptText = () =>
    document.querySelector(".session-card-term")?.textContent ?? "";
  const answerFor = (prompt: string) =>
    WORDS.find(([sv]) => sv === prompt)?.[1] ?? "";
  const answerBox = () =>
    screen.findByRole("textbox", { name: "Your answer (English)" });

  /** Types the right answer for every remaining card until the session ends. */
  async function solveRest(user: User) {
    while (
      screen.queryByRole("heading", { name: "Session complete" }) === null
    ) {
      const prompt = promptText();
      await user.type(await answerBox(), answerFor(prompt));
      await user.click(screen.getByRole("button", { name: "Check" }));
      // Next skips the wait before the automatic advance.
      const next = screen.queryByRole("button", { name: "Next" });
      if (next !== null) {
        await user.click(next);
      }
      await waitFor(() => {
        expect(
          promptText() !== prompt ||
            screen.queryByRole("heading", { name: "Session complete" }) !==
              null,
        ).toBe(true);
      });
    }
  }

  async function startWithMistake(user: User) {
    await startWriting(user);
    await user.type(await answerBox(), "zzzzz");
    await user.click(screen.getByRole("button", { name: "Check" }));
  }

  it("NH-11: a perfect Writing session offers the games and stores one play", async () => {
    const user = userEvent.setup();
    await startWriting(user);

    await solveRest(user);

    expect(
      await screen.findByRole("heading", { name: "You won a mini-game!" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: /Mascot memory/ })).toHaveAttribute(
      "href",
      "#/games/memory",
    );
    expect(screen.getByRole("link", { name: /Catch it!/ })).toBeVisible();
    expect(screen.getByRole("link", { name: /Pattern pads/ })).toBeVisible();
    expect(localStorage.getItem(GAME_UNLOCK_KEY)).not.toBeNull();
  });

  it("NH-11: a perfect session that is too short earns nothing", async () => {
    const user = userEvent.setup();
    await startWriting(user, WORDS.slice(0, 4));

    await solveRest(user);

    expect(screen.queryByText("You won a mini-game!")).toBeNull();
    expect(localStorage.getItem(GAME_UNLOCK_KEY)).toBeNull();
  });

  it("NH-11: a wrong first answer earns nothing, even if the repeat is right", async () => {
    const user = userEvent.setup();
    await startWithMistake(user);
    await user.click(screen.getByRole("button", { name: "Next" }));

    await solveRest(user);

    expect(screen.queryByText("You won a mini-game!")).toBeNull();
    expect(localStorage.getItem(GAME_UNLOCK_KEY)).toBeNull();
  });

  it("NH-11: overriding a wrong verdict does not count as all correct", async () => {
    const user = userEvent.setup();
    await startWithMistake(user);
    await user.click(screen.getByRole("button", { name: "I was right" }));

    await solveRest(user);

    expect(screen.queryByText("You won a mini-game!")).toBeNull();
    expect(localStorage.getItem(GAME_UNLOCK_KEY)).toBeNull();
  });

  it("NH-11: a hint means the session is not perfect", async () => {
    const user = userEvent.setup();
    await startWriting(user);
    await user.click(screen.getByRole("button", { name: "Hint" }));
    await user.type(await answerBox(), answerFor(promptText()));
    await user.click(screen.getByRole("button", { name: "Check" }));
    await user.click(await screen.findByRole("button", { name: "Next" }));

    await solveRest(user);

    expect(screen.queryByText("You won a mini-game!")).toBeNull();
    expect(localStorage.getItem(GAME_UNLOCK_KEY)).toBeNull();
  });
});

describe("reaching the daily goal", () => {
  /** A flashcard set with four of today's five answers already given. */
  async function seedNearGoal() {
    const { set, pairs } = setWithPairs("Week 1", [
      ["hus", "house"],
      ["bil", "car"],
    ]);
    const date = localDateKey(Date.now());
    await seedDatabase({
      sets: [set],
      pairs,
      activity: [
        {
          id: `${set.id}:${date}`,
          setId: set.id,
          date,
          answered: 4,
          correct: 0,
        },
      ],
      settings: makeSettings({ activeSetId: set.id, dailyGoal: 5 }),
    });
    window.location.hash = "#/train/flashcards";
  }

  async function gradeWrong(user: ReturnType<typeof userEvent.setup>) {
    await user.click(
      await screen.findByRole("button", { name: "Show answer" }),
    );
    await user.click(screen.getByRole("button", { name: "Not yet" }));
  }

  it("NH-11: gives a play right away, even with mistakes and when the session is left", async () => {
    await seedNearGoal();
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Start" }));
    expect(localStorage.getItem(GAME_UNLOCK_KEY)).toBeNull();

    await gradeWrong(user);

    expect(localStorage.getItem(GAME_UNLOCK_KEY)).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Quit" }));
    window.location.hash = "#/";
    expect(
      await screen.findByRole("link", { name: "You have a game to play!" }),
    ).toHaveAttribute("href", "#/games");
  });

  it("NH-11: offers the games on the end screen with the reason", async () => {
    await seedNearGoal();
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Start" }));
    for (let card = 0; card < 4; card += 1) {
      await gradeWrong(user);
    }

    expect(
      await screen.findByText("You reached today’s goal! Pick a game to play."),
    ).toBeVisible();
  });

  it("NH-11: gives no second play on the same day", async () => {
    await seedNearGoal();
    saveGoalRewardDate(localDateKey(Date.now()));
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Start" }));

    await gradeWrong(user);

    expect(localStorage.getItem(GAME_UNLOCK_KEY)).toBeNull();
  });
});

describe("playing", () => {
  it("NH-11: a locked game cannot be started", async () => {
    window.location.hash = "#/games/memory";
    await seedOneWord();
    render(<App />);

    expect(
      await screen.findByText("This game is locked right now."),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
  });

  it("NH-11: opening a game keeps the play; pressing Start uses it up and counts down", async () => {
    window.location.hash = "#/games/memory";
    grantPlay();
    await seedOneWord();
    render(<App />);

    const start = await screen.findByRole("button", { name: "Start" });
    expect(localStorage.getItem(GAME_UNLOCK_KEY)).not.toBeNull();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.click(start);

    expect(localStorage.getItem(GAME_UNLOCK_KEY)).toBeNull();
    for (const step of ["3", "2", "1", "Go!"]) {
      expect(screen.getByText(step)).toBeVisible();
      advance(COUNTDOWN_STEP_MS);
    }
    expect(
      screen.getAllByRole("button", { name: /^Card \d+, face down$/ }),
    ).toHaveLength(12);
  });

  it("NH-11: a running game can be left, which phones need because the tab bar is hidden", async () => {
    window.location.hash = "#/games/simon";
    grantPlay();
    await seedOneWord();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("button", { name: "Start" });
    expect(screen.queryByRole("link", { name: "Leave the game" })).toBeNull();

    await startGame();
    vi.useRealTimers();
    await user.click(screen.getByRole("link", { name: "Leave the game" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Games" }),
    ).toBeVisible();
  });

  it("NH-11: game sounds are on by default and can be muted", async () => {
    vi.stubGlobal("AudioContext", vi.fn());
    window.location.hash = "#/games/catch";
    grantPlay();
    await seedOneWord();
    const user = userEvent.setup();
    render(<App />);

    const toggle = await screen.findByRole("button", { name: "Game sounds" });
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    await user.click(toggle);

    expect(toggle).toHaveAttribute("aria-pressed", "false");
    vi.unstubAllGlobals();
  });

  it.each(["memory", "catch", "simon"])(
    "FR-BP-11: %s has no accessibility violations before and while playing",
    async (game) => {
      window.location.hash = `#/games/${game}`;
      grantPlay();
      await seedOneWord();
      const { container } = render(<App />);
      await screen.findByRole("button", { name: "Start" });
      expect(await axe(container)).toHaveNoViolations();

      await startGame();
      vi.useRealTimers();

      expect(await axe(container)).toHaveNoViolations();
    },
  );
});

describe("memory", () => {
  async function openMemory() {
    window.location.hash = "#/games/memory";
    grantPlay();
    await seedOneWord();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("button", { name: "Start" });
    return user;
  }

  it("NH-11: cards turn over and arrow keys move between them", async () => {
    const user = await openMemory();
    await startGame();
    vi.useRealTimers();

    const first = screen.getByRole("button", { name: "Card 1, face down" });
    expect(first).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(
      screen.getByRole("button", { name: "Card 2, face down" }),
    ).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(
      screen.getByRole("button", { name: "Card 6, face down" }),
    ).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(screen.getByText("Moves: 0")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Card 6, face down" }),
    ).toBeNull();
  });

  it("NH-11: the player chooses the board size, and arrow keys follow its columns", async () => {
    const user = await openMemory();
    expect(screen.getByRole("radio", { name: /Easy/ })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: /Hard/ }));
    await startGame();
    vi.useRealTimers();

    expect(memoryCards()).toHaveLength(20);
    await user.keyboard("{ArrowDown}");
    expect(
      screen.getByRole("button", { name: "Card 6, face down" }),
    ).toHaveFocus();
  });

  /** Turns over two cards that do not match and returns the first one. */
  function turnMismatch() {
    const [first, ...others] = memoryCards();
    const different = others.find(
      (card) => first !== undefined && pictureOf(card) !== pictureOf(first),
    );
    if (first === undefined || different === undefined) {
      throw new Error("no two different cards");
    }
    fireEvent.click(first);
    fireEvent.click(different);
    return first;
  }

  it("NH-11: with reduced motion a mismatch stays until another card is picked", async () => {
    reduceMotion();
    await openMemory();
    await startGame();

    const first = turnMismatch();

    expect(
      screen.getByText("Pick another card to turn these back."),
    ).toBeVisible();
    advance(60_000);
    expect(first).not.toHaveAccessibleName("Card 1, face down");
  });

  it("NH-11: otherwise a mismatch turns back by itself", async () => {
    await openMemory();
    await startGame();

    const first = turnMismatch();
    expect(first).not.toHaveAccessibleName("Card 1, face down");
    advance(1100);

    expect(first).toHaveAccessibleName("Card 1, face down");
  });

  it("NH-11: finding every pair celebrates the board, then shows stars and the new best", async () => {
    await openMemory();
    await startGame();

    const pictures = new Set(memoryCards().map(pictureOf));
    for (const picture of pictures) {
      for (const card of memoryCards()) {
        if (pictureOf(card) === picture) {
          fireEvent.click(card);
        }
      }
    }

    // The finished board stays for a moment instead of vanishing.
    expect(screen.getByText("You found them all!")).toBeVisible();
    expect(memoryCards()).toHaveLength(12);
    advance(1800);
    expect(
      screen.getByRole("heading", { name: "All pairs found in 6 moves!" }),
    ).toHaveFocus();
    expect(screen.getByRole("img", { name: "3 of 3 stars" })).toBeVisible();
    expect(screen.getByText(/New best!/)).toBeVisible();
    expect(screen.getByText("Best: 6 moves")).toBeVisible();
    expect(loadGameScores()).toEqual({ "memory-easy": 6 });
  });
});

describe("pattern pads", () => {
  /** Every random pad is the blue one. */
  async function playSimon() {
    vi.spyOn(Math, "random").mockReturnValue(0);
    window.location.hash = "#/games/simon";
    grantPlay();
    await seedOneWord();
    render(<App />);
    await startGame();
  }

  /** Lets the pattern of the first round play to its end. */
  function watchPattern() {
    advance(2000);
    expect(screen.getByText(/^Your turn!/)).toBeVisible();
  }

  it("NH-11: a mistake costs a heart and the pattern is shown again", async () => {
    await playSimon();
    expect(screen.getByText("Watch the pattern…")).toBeVisible();
    watchPattern();
    expect(screen.getByText("Lives: ❤️❤️❤️")).toBeVisible();

    fireEvent.keyDown(window, { key: "3" });

    expect(screen.getByText("Lives: ❤️❤️")).toBeVisible();
    expect(screen.getByText("Oops! Watch it once more…")).toBeVisible();
    expect(screen.getByText("Round 1")).toBeVisible();
  });

  it("NH-11: the game ends with the last heart and the games lock again", async () => {
    await playSimon();
    for (let mistake = 0; mistake < 3; mistake += 1) {
      watchPattern();
      fireEvent.keyDown(window, { key: "3" });
    }

    expect(screen.getByText("Out of hearts!")).toBeVisible();
    advance(1200);
    expect(
      screen.getByText("Game over! You repeated 0 patterns."),
    ).toBeVisible();
    expect(screen.getByRole("img", { name: "1 of 3 stars" })).toBeVisible();
    vi.useRealTimers();
    await userEvent.click(screen.getByRole("link", { name: "Back to games" }));
    expect(await screen.findByText(/Locked\. Answer every word/)).toBeVisible();
  });

  it("NH-11: the pad buttons work and a correct pattern scores", async () => {
    await playSimon();
    watchPattern();

    fireEvent.click(screen.getByRole("button", { name: /^Blue/ }));

    expect(screen.getByText("Round 2")).toBeVisible();
    expect(screen.getByText("Score: 10")).toBeVisible();
  });
});

describe("catch it", () => {
  /** Longest step the game accepts, so a round needs as few frames as possible. */
  const FRAME_MS = 50;
  let pending: FrameRequestCallback | null = null;
  let clock = 0;

  /**
   * Plays `ms` of the game frame by frame but renders only once at the end,
   * which is what makes a whole round fast on any machine.
   */
  function play(ms: number) {
    act(() => {
      for (let played = 0; played < ms; played += FRAME_MS) {
        clock += FRAME_MS;
        const frame = pending;
        pending = null;
        frame?.(clock);
      }
    });
  }

  async function playCatch(random: number) {
    pending = null;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((frame) => {
      pending = frame;
      return 1;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {
      pending = null;
    });
    vi.spyOn(Math, "random").mockReturnValue(random);
    window.location.hash = "#/games/catch";
    grantPlay();
    await seedOneWord();
    render(<App />);
    await startGame();
    // The first frame only starts the clock of the game.
    play(FRAME_MS);
    return screen.getByRole("application");
  }

  it("NH-11: catches fruit, builds a combo and ends when time is up", async () => {
    // 0.5 drops apples exactly above the starting position.
    const field = await playCatch(0.5);
    expect(field).toHaveFocus();
    expect(screen.getByText("Score: 0")).toBeVisible();

    play(8_000);
    expect(screen.getByText("Combo x2")).toBeVisible();

    play(50_000);
    expect(screen.queryByText("Time’s up!")).toBeNull();
    play(2_000);
    expect(screen.getByText("Time’s up!")).toBeVisible();
    advance(1500);
    expect(
      screen.getByRole("heading", { name: /^Round over! You got \d+ points/ }),
    ).toBeVisible();
    expect(loadGameScores().catch).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Back to games" })).toBeVisible();
  });

  it("NH-11: holding an arrow key steers the basket away from the bombs", async () => {
    // 0 drops bombs on the far left (margin 8), the basket starts in the middle.
    const field = await playCatch(0);
    fireEvent.keyDown(field, { key: "ArrowRight" });
    play(4_000);
    expect(screen.getByText("Lives: ❤️❤️❤️")).toBeVisible();

    fireEvent.keyUp(field, { key: "ArrowRight" });
    fireEvent.keyDown(field, { key: "ArrowLeft" });
    play(10_000);

    expect(screen.getByText("Out of hearts!")).toBeVisible();
    advance(1500);
    expect(
      screen.getByRole("heading", { name: "Round over! You got 0 points." }),
    ).toBeVisible();
    expect(screen.queryByText(/New best!/)).toBeNull();
  });

  it("NH-11: the basket follows a mouse, and a finger only while it touches", async () => {
    const field = await playCatch(0.5);
    vi.spyOn(field, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 200, 240),
    );
    const basketLeft = () =>
      field.querySelector<HTMLElement>(".catch-player")?.style.left;

    fireEvent.pointerMove(field, { pointerType: "touch", clientX: 60 });
    play(FRAME_MS);
    expect(basketLeft()).toBe("50%");
    fireEvent.pointerDown(field, { pointerType: "touch", clientX: 60 });
    play(FRAME_MS);
    expect(basketLeft()).toBe("30%");
    fireEvent.pointerMove(field, { pointerType: "mouse", clientX: 140 });
    play(FRAME_MS);
    expect(basketLeft()).toBe("70%");
  });
});
