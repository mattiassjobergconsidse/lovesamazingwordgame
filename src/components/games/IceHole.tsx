import type { Cell } from "../../core/dragonGame";
import { atCell } from "./iceCell";

/** A hole in the ice (NH-20). Decorative SVG. */
export function IceHole({ cell }: { readonly cell: Cell }) {
  return (
    <g transform={atCell(cell)}>
      <ellipse
        cx="5"
        cy="5"
        rx="4.5"
        ry="4"
        fill="var(--game-blue)"
        stroke="var(--game-white)"
        strokeWidth="0.9"
      />
      <ellipse
        cx="5"
        cy="5.6"
        rx="3.5"
        ry="2.8"
        fill="color-mix(in srgb, var(--game-blue) 45%, var(--game-ink))"
      />
      <path
        d="M3 5.5q1-.8 2 0t2 0"
        fill="none"
        stroke="var(--game-sky)"
        strokeWidth="0.5"
        strokeLinecap="round"
      />
    </g>
  );
}
