import type { ReactNode } from "react";
import { FOUR_ROWS, type FourSide } from "../../core/fourGame";

interface FourColumnProps {
  /** What a screen reader says: the column and its discs. */
  readonly label: string;
  /** From the bottom up. */
  readonly discs: readonly FourSide[];
  /** Rows that belong to the winning line. */
  readonly winningRows: readonly number[];
  readonly canPlay: boolean;
  /** Whether the newest disc is in this column, so only that one falls in. */
  readonly isLastMove: boolean;
  /** The face on a side's discs. */
  readonly renderFace: (side: FourSide) => ReactNode;
  readonly onDrop: () => void;
}

/** One column of Four in a Row, a button as tall as the board (NH-20). */
export function FourColumn({
  label,
  discs,
  winningRows,
  canPlay,
  isLastMove,
  renderFace,
  onDrop,
}: FourColumnProps) {
  return (
    <button
      type="button"
      className="four-column"
      aria-label={label}
      // Not `disabled`: the keyboard focus has to stay while the rival thinks.
      aria-disabled={!canPlay}
      onClick={onDrop}
    >
      {Array.from({ length: FOUR_ROWS }, (_, index) => {
        const row = FOUR_ROWS - 1 - index;
        const side = discs[row];
        return (
          <span key={row} className="four-hole">
            {side !== undefined && (
              <span
                className="four-disc"
                data-side={side}
                data-row={row}
                data-new={isLastMove && row === discs.length - 1}
                data-win={winningRows.includes(row)}
              >
                {renderFace(side)}
              </span>
            )}
          </span>
        );
      })}
    </button>
  );
}
