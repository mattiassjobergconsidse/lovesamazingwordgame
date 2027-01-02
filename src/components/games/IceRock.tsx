import type { Cell } from "../../core/dragonGame";
import { atCell } from "./iceCell";

/** A snowy rock that stops a slide (NH-20). Decorative SVG. */
export function IceRock({ cell }: { readonly cell: Cell }) {
  return (
    <g transform={atCell(cell)}>
      <path
        d="M1 9C0 6 1.5 2.5 4 1.5c2.5-1 4.5.5 5 3 .4 2 .4 3.5 0 4.5z"
        fill="color-mix(in srgb, var(--game-purple) 30%, var(--game-ink))"
        stroke="var(--game-ink)"
        strokeWidth="0.5"
        strokeLinejoin="round"
      />
      <path
        d="M1.8 4.5C2.5 2.5 4 1.3 5.8 1.3c1.7 0 2.9 1.3 3.1 3-1 .8-1.5-.4-2.4.3-1 .8-1.5-.6-2.5 0-.8.5-1.3.5-2.2-.1z"
        fill="var(--game-white)"
      />
    </g>
  );
}
