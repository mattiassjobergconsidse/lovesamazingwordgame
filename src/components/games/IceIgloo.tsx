import type { Cell } from "../../core/dragonGame";
import { atCell } from "./iceCell";

/** The igloo, the goal of every puzzle (NH-20). Decorative SVG. */
export function IceIgloo({ cell }: { readonly cell: Cell }) {
  return (
    <g transform={atCell(cell)}>
      <path
        d="M.3 9.3C.3 3.5 2.3 1 5 1s4.7 2.5 4.7 8.3z"
        fill="var(--game-white)"
        stroke="var(--game-ink)"
        strokeWidth="0.5"
      />
      <path
        d="M1 5.5h8M2 3.2h6M5 1v2.2M3 3.2v2.3M7 3.2v2.3M1.8 5.5v3.8M8.2 5.5v3.8"
        stroke="var(--game-sky)"
        strokeWidth="0.45"
      />
      <path
        d="M3 9.3V7.5a2 2 0 0 1 4 0v1.8z"
        fill="var(--game-orange)"
        stroke="var(--game-ink)"
        strokeWidth="0.5"
      />
    </g>
  );
}
