import type { GameLevel } from "./gameLevel";
import type { Rng } from "./shuffle";

/** Size of the board. */
export const FOUR_COLUMNS = 7;
export const FOUR_ROWS = 6;
/** Most rounds in a match; winning two ends it early. */
export const FOUR_ROUNDS = 3;
const WINS_NEEDED = 2;

/** Points for a won round, by how strong the opponent plays. */
const WIN_POINTS: Readonly<Record<GameLevel, number>> = {
  easy: 100,
  medium: 200,
  hard: 300,
};
/** A quick win is worth more: points for each cell still empty. */
const EMPTY_CELL_POINTS = 5;
const DRAW_POINTS = 50;

/** Who a disc belongs to. */
export type FourSide = "player" | "rival";

/** The discs of each column, from the bottom up. */
export type FourBoard = readonly (readonly FourSide[])[];

/** One cell; row 0 is at the bottom. */
export interface FourCell {
  readonly column: number;
  readonly row: number;
}

/** How a round stands. */
export type FourStatus = "playing" | "won" | "lost" | "draw";

/** Immutable state of a Four in a Row match. */
export interface FourState {
  readonly level: GameLevel;
  readonly board: FourBoard;
  readonly turn: FourSide;
  readonly status: FourStatus;
  /** The winning cells, empty while nobody has won. */
  readonly line: readonly FourCell[];
  /** The latest disc, `null` at the start of a round. */
  readonly lastMove: FourCell | null;
  /** From 1. */
  readonly round: number;
  readonly playerWins: number;
  readonly rivalWins: number;
  readonly score: number;
}

const DIRECTIONS: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

/** Every group of four cells on the board; whoever fills one wins. */
const LINES: readonly (readonly FourCell[])[] = Array.from(
  { length: FOUR_COLUMNS * FOUR_ROWS },
  (_, index) => ({
    column: index % FOUR_COLUMNS,
    row: Math.floor(index / FOUR_COLUMNS),
  }),
).flatMap((start) =>
  DIRECTIONS.map(([dx, dy]) =>
    [0, 1, 2, 3].map((step) => ({
      column: start.column + dx * step,
      row: start.row + dy * step,
    })),
  ).filter((cells) =>
    cells.every(
      ({ column, row }) => column < FOUR_COLUMNS && row >= 0 && row < FOUR_ROWS,
    ),
  ),
);

/** Trying the middle first finds good moves sooner, which makes the search faster. */
const SEARCH_ORDER: readonly number[] = [3, 2, 4, 1, 5, 0, 6];

/** An empty board. */
export function emptyBoard(): FourBoard {
  return Array.from({ length: FOUR_COLUMNS }, () => []);
}

/** Starts a match; the player begins. */
export function createFourGame(level: GameLevel): FourState {
  return {
    level,
    board: emptyBoard(),
    turn: "player",
    status: "playing",
    line: [],
    lastMove: null,
    round: 1,
    playerWins: 0,
    rivalWins: 0,
    score: 0,
  };
}

function otherSide(side: FourSide): FourSide {
  return side === "player" ? "rival" : "player";
}

/** Columns that still have room, in the order the computer looks at them. */
function openColumns(board: FourBoard): number[] {
  return SEARCH_ORDER.filter((column) => canDrop(board, column));
}

/** Whether a disc fits in the column. */
export function canDrop(board: FourBoard, column: number): boolean {
  const discs = board[column];
  return discs !== undefined && discs.length < FOUR_ROWS;
}

function withDisc(board: FourBoard, column: number, side: FourSide): FourBoard {
  return board.map((discs, index) =>
    index === column ? [...discs, side] : discs,
  );
}

function countDiscs(board: FourBoard): number {
  return board.reduce((sum, discs) => sum + discs.length, 0);
}

/** The four cells that win for `side`, empty when there are none. */
export function winningLine(
  board: FourBoard,
  side: FourSide,
): readonly FourCell[] {
  return (
    LINES.find((cells) =>
      cells.every(({ column, row }) => board[column]?.[row] === side),
    ) ?? []
  );
}

/** Points for the player when a round ends. */
function roundPoints(
  status: FourStatus,
  board: FourBoard,
  level: GameLevel,
): number {
  if (status === "won") {
    const empty = FOUR_COLUMNS * FOUR_ROWS - countDiscs(board);
    return WIN_POINTS[level] + empty * EMPTY_CELL_POINTS;
  }
  return status === "draw" ? DRAW_POINTS : 0;
}

/**
 * Drops a disc for the side whose turn it is.
 *
 * @returns The next state; a full column or a finished round changes nothing.
 */
export function dropDisc(state: FourState, column: number): FourState {
  if (state.status !== "playing" || !canDrop(state.board, column)) {
    return state;
  }
  const board = withDisc(state.board, column, state.turn);
  const line = winningLine(board, state.turn);
  const isFull = countDiscs(board) === FOUR_COLUMNS * FOUR_ROWS;
  const status: FourStatus =
    line.length > 0
      ? state.turn === "player"
        ? "won"
        : "lost"
      : isFull
        ? "draw"
        : "playing";
  return {
    ...state,
    board,
    line,
    status,
    lastMove: { column, row: (board[column]?.length ?? 1) - 1 },
    turn: otherSide(state.turn),
    playerWins: state.playerWins + (status === "won" ? 1 : 0),
    rivalWins: state.rivalWins + (status === "lost" ? 1 : 0),
    score: state.score + roundPoints(status, board, state.level),
  };
}

/** Whether no round is left to play. */
export function isMatchOver(state: FourState): boolean {
  return (
    state.status !== "playing" &&
    (state.round >= FOUR_ROUNDS ||
      state.playerWins >= WINS_NEEDED ||
      state.rivalWins >= WINS_NEEDED)
  );
}

/** Clears the board for the next round; the two sides take turns to begin. */
export function nextRound(state: FourState): FourState {
  if (state.status === "playing" || isMatchOver(state)) {
    return state;
  }
  const round = state.round + 1;
  return {
    ...createFourGame(state.level),
    round,
    turn: round % 2 === 1 ? "player" : "rival",
    playerWins: state.playerWins,
    rivalWins: state.rivalWins,
    score: state.score,
  };
}

/** How the match ended for the player. */
export function matchResult(state: FourState): "won" | "lost" | "draw" {
  if (state.playerWins === state.rivalWins) {
    return "draw";
  }
  return state.playerWins > state.rivalWins ? "won" : "lost";
}

/** How strong the rival plays. */
interface Brain {
  /** Moves it looks ahead. */
  readonly depth: number;
  /** How often it drops a disc anywhere instead of thinking. */
  readonly carelessness: number;
}

const BRAINS: Readonly<Record<GameLevel, Brain>> = {
  easy: { depth: 1, carelessness: 0.35 },
  medium: { depth: 3, carelessness: 0.1 },
  hard: { depth: 5, carelessness: 0 },
};

const WIN_VALUE = 10_000;
/** Value of a group of four by the number of own discs in it, the rest empty. */
const LINE_VALUES: readonly number[] = [0, 1, 5, 25];

/** How good the board looks for `side` without looking further ahead. */
function evaluateBoard(board: FourBoard, side: FourSide): number {
  let value = 0;
  for (const cells of LINES) {
    let own = 0;
    let others = 0;
    for (const { column, row } of cells) {
      const disc = board[column]?.[row];
      if (disc === side) {
        own += 1;
      } else if (disc !== undefined) {
        others += 1;
      }
    }
    if (others === 0) {
      value += LINE_VALUES[own] ?? 0;
    } else if (own === 0) {
      value -= LINE_VALUES[others] ?? 0;
    }
  }
  return value;
}

/** Negamax search with alpha-beta pruning: the value of the board for the side to move. */
function searchBoard(
  board: FourBoard,
  side: FourSide,
  depth: number,
  alpha: number,
  beta: number,
): number {
  if (winningLine(board, otherSide(side)).length > 0) {
    // More depth left means a quicker defeat, which counts as worse.
    return -WIN_VALUE - depth;
  }
  const columns = openColumns(board);
  if (columns.length === 0) {
    return 0;
  }
  if (depth === 0) {
    return evaluateBoard(board, side);
  }
  let best = alpha;
  for (const column of columns) {
    const value = -searchBoard(
      withDisc(board, column, side),
      otherSide(side),
      depth - 1,
      -beta,
      -best,
    );
    best = Math.max(best, value);
    if (best >= beta) {
      break;
    }
  }
  return best;
}

/**
 * Chooses the rival's column.
 *
 * @param rng Decides when a weaker rival is careless, and between equally good moves.
 * @returns A column with room, or `null` when the board is full.
 */
export function pickRivalColumn(
  board: FourBoard,
  level: GameLevel,
  rng: Rng,
): number | null {
  const columns = openColumns(board);
  const pick = (from: readonly number[]) =>
    from[Math.floor(rng() * from.length)] ?? null;
  const { depth, carelessness } = BRAINS[level];
  if (rng() < carelessness) {
    return pick(columns);
  }
  const rated = columns.map((column) => ({
    column,
    value: -searchBoard(
      withDisc(board, column, "rival"),
      "player",
      depth,
      -Infinity,
      Infinity,
    ),
  }));
  const best = Math.max(...rated.map(({ value }) => value));
  return pick(
    rated.filter(({ value }) => value === best).map(({ column }) => column),
  );
}
