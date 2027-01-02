import { describe, expect, it } from "vitest";
import {
  FOUR_COLUMNS,
  FOUR_ROWS,
  canDrop,
  createFourGame,
  dropDisc,
  emptyBoard,
  isMatchOver,
  matchResult,
  nextRound,
  pickRivalColumn,
  winningLine,
  type FourBoard,
  type FourSide,
  type FourState,
} from "./fourGame";
import { GAME_LEVELS } from "./gameLevel";

/** Plays the columns in turn, starting with whoever begins. */
function playColumns(state: FourState, columns: readonly number[]): FourState {
  return columns.reduce(dropDisc, state);
}

/** Builds a board from text rows, top row first: P, R or a dot. */
function boardOf(...rows: readonly string[]): FourBoard {
  return Array.from({ length: FOUR_COLUMNS }, (_, column) =>
    [...rows]
      .reverse()
      .map((row) => row[column])
      .filter((cell) => cell === "P" || cell === "R")
      .map((cell): FourSide => (cell === "P" ? "player" : "rival")),
  );
}

/** Never careless, and the first of equally good moves. */
const sharp = () => 0.99;

describe("dropDisc", () => {
  it("NH-20: discs stack up and the sides take turns", () => {
    const state = playColumns(createFourGame("easy"), [2, 2]);
    expect(state.board[2]).toEqual(["player", "rival"]);
    expect(state).toMatchObject({
      turn: "player",
      lastMove: { column: 2, row: 1 },
    });
  });

  it("NH-20: a full or unknown column changes nothing", () => {
    const full = playColumns(createFourGame("easy"), [0, 0, 0, 0, 0, 0]);
    expect(full.board[0]).toHaveLength(FOUR_ROWS);
    expect(dropDisc(full, 0)).toBe(full);
    expect(dropDisc(full, 9)).toBe(full);
    expect(canDrop(full.board, 1)).toBe(true);
  });

  it("NH-20: four of the player's discs win the round; a quick win is worth more", () => {
    const state = playColumns(createFourGame("medium"), [0, 1, 0, 1, 0, 1, 0]);
    expect(state).toMatchObject({
      status: "won",
      playerWins: 1,
      score: 200 + 35 * 5,
    });
    expect(state.line).toHaveLength(4);
    expect(dropDisc(state, 3)).toBe(state);
  });

  it("NH-20: four of the rival's discs lose the round", () => {
    const state = playColumns(
      { ...createFourGame("hard"), turn: "rival" },
      [0, 1, 0, 1, 0, 1, 0],
    );
    expect(state).toMatchObject({ status: "lost", rivalWins: 1, score: 0 });
  });

  it("NH-20: a full board without a line is a draw", () => {
    const board = boardOf(
      ".RRPPRR",
      "RPPRRPP",
      "PRRPPRR",
      "RPPRRPP",
      "PRRPPRR",
      "RPPRRPP",
    );
    const state = dropDisc({ ...createFourGame("easy"), board }, 0);
    expect(state).toMatchObject({ status: "draw", score: 50 });
  });
});

describe("winningLine", () => {
  it.each([
    ["across", boardOf("PPPP...")],
    ["down", boardOf("..P....", "..P....", "..P....", "..P....")],
    ["rising", boardOf("...P...", "..PR...", ".PRR...", "PRRR...")],
    ["falling", boardOf("...P...", "...RP..", "...RRP.", "...RRRP")],
  ])("NH-20: finds a line %s", (_, board) => {
    expect(winningLine(board, "player")).toHaveLength(4);
    expect(winningLine(board, "rival")).toEqual([]);
  });

  it("NH-20: three discs, or a line around the edge, are not enough", () => {
    expect(winningLine(boardOf("PPP...."), "player")).toEqual([]);
    expect(winningLine(boardOf("PP...PP"), "player")).toEqual([]);
  });
});

describe("match", () => {
  const winRound = (state: FourState) =>
    playColumns({ ...state, turn: "player" }, [0, 1, 0, 1, 0, 1, 0]);

  it("NH-20: the sides take turns to begin and the score is kept", () => {
    const won = winRound(createFourGame("easy"));
    expect(isMatchOver(won)).toBe(false);
    const second = nextRound(won);
    expect(second).toMatchObject({
      round: 2,
      turn: "rival",
      status: "playing",
      playerWins: 1,
      score: won.score,
      lastMove: null,
    });
    expect(second.board).toEqual(emptyBoard());
  });

  it("NH-20: two won rounds win the match at once", () => {
    const state = winRound(nextRound(winRound(createFourGame("easy"))));
    expect(isMatchOver(state)).toBe(true);
    expect(matchResult(state)).toBe("won");
    expect(nextRound(state)).toBe(state);
  });

  it("NH-20: after three rounds the match ends, also undecided", () => {
    const game: FourState = {
      ...createFourGame("easy"),
      status: "draw",
      round: 3,
    };
    expect(isMatchOver(game)).toBe(true);
    expect(matchResult(game)).toBe("draw");
    expect(matchResult({ ...game, rivalWins: 1 })).toBe("lost");
  });

  it("NH-20: a running round cannot be skipped", () => {
    const state = createFourGame("easy");
    expect(isMatchOver(state)).toBe(false);
    expect(nextRound(state)).toBe(state);
  });
});

describe("pickRivalColumn", () => {
  it.each(GAME_LEVELS)("NH-20: a %s rival takes a win it notices", (level) => {
    expect(pickRivalColumn(boardOf("RRR..PP"), level, sharp)).toBe(3);
  });

  it.each(GAME_LEVELS)("NH-20: a %s rival stops a line it notices", (level) => {
    expect(pickRivalColumn(boardOf("PPP...R"), level, sharp)).toBe(3);
  });

  it("NH-20: a careless rival drops a disc anywhere there is room", () => {
    const board = boardOf("PPP...R");
    expect(pickRivalColumn(board, "easy", () => 0.3)).not.toBe(3);
    expect(pickRivalColumn(board, "hard", () => 0)).toBe(3);
  });

  it("NH-20: a sharp rival sees a double threat coming", () => {
    // Two in the middle with both sides open wins unless it is stopped now.
    const column = pickRivalColumn(boardOf("..PP..."), "hard", sharp);
    expect([1, 4]).toContain(column);
  });

  it("NH-20: a full board leaves nothing to pick", () => {
    const full = emptyBoard().map(() =>
      Array.from({ length: FOUR_ROWS }, (): FourSide => "player"),
    );
    expect(pickRivalColumn(full, "easy", () => 0)).toBeNull();
  });
});
