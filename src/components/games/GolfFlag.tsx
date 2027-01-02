import type { GolfPoint } from "../../core/golfCourse";
import { CUP_RADIUS } from "../../core/golfGame";

/** The cup with its flag (NH-20). Decorative SVG. */
export function GolfFlag({ at }: { readonly at: GolfPoint }) {
  return (
    <g transform={`translate(${String(at.x)} ${String(at.y)})`}>
      <circle r={CUP_RADIUS} fill="var(--game-ink)" />
      <path
        d="M0 0V-17"
        stroke="var(--game-white)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        className="golf-flag"
        d="M.5-17L11-13.5.5-10z"
        fill="var(--game-red)"
        stroke="var(--game-ink)"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
    </g>
  );
}
