import { STAR_PATH } from "./starPath";

interface HopStarProps {
  /** Centre in field units. */
  readonly x: number;
  readonly y: number;
}

/** A star to collect in Sky Hop (NH-20). Decorative SVG. */
export function HopStar({ x, y }: HopStarProps) {
  return (
    <g transform={`translate(${String(x)} ${String(y)}) scale(0.22)`}>
      <path
        className="hop-star"
        d={STAR_PATH}
        transform="translate(-24 -24)"
        fill="var(--game-yellow)"
        stroke="var(--game-ink)"
        strokeWidth="4"
        strokeLinejoin="round"
      />
    </g>
  );
}
