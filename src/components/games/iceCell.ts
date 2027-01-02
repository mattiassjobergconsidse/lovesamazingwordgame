import type { Cell } from "../../core/dragonGame";

/** Size of one cell in the drawing of Ice Slide. */
export const ICE_CELL = 10;

/** Moves a drawing made for one cell to where the cell is. */
export function atCell({ x, y }: Cell): string {
  return `translate(${String(x * ICE_CELL)} ${String(y * ICE_CELL)})`;
}
