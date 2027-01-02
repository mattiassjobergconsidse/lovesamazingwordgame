import type { CloudKind } from "../../core/hopGame";

const FILLS: Readonly<Record<CloudKind, string>> = {
  cloud: "var(--game-white)",
  drift: "var(--game-sky)",
  fragile: "color-mix(in srgb, var(--game-ink) 35%, var(--game-white))",
  spring: "var(--game-white)",
};

/** Width the cloud is drawn at before it is scaled. */
const DRAWN_WIDTH = 40;

interface HopCloudArtProps {
  readonly kind: CloudKind;
  /** Centre in field units. */
  readonly x: number;
  /** Line the player lands on, in SVG direction. */
  readonly y: number;
  readonly width: number;
}

/** One cloud of Sky Hop; its kind shows in the colour and in a detail of its own (NH-20). */
export function HopCloudArt({ kind, x, y, width }: HopCloudArtProps) {
  return (
    <g
      transform={`translate(${String(x)} ${String(y)}) scale(${String(width / DRAWN_WIDTH)})`}
    >
      {kind === "spring" && (
        <path
          d="M-6 2h12M-5 -1h10M-6 -4h12M-5 -7h10"
          stroke="var(--game-red)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      )}
      <path
        d="M-15 13a6.5 6.5 0 0 1-1-12.7 8 8 0 0 1 11.5-1.3 9.5 9.5 0 0 1 12.5 0.5 7.5 7.5 0 0 1 9 2.2 6 6 0 0 1-1 11.3z"
        fill={FILLS[kind]}
        stroke="var(--game-ink)"
        strokeWidth="1.3"
        strokeDasharray={kind === "fragile" ? "3 2" : undefined}
      />
      {kind === "fragile" && (
        <path
          d="M-3 1l3 4-4 3 4 4"
          fill="none"
          stroke="var(--game-ink)"
          strokeWidth="1.3"
        />
      )}
      {kind === "drift" && (
        <path
          d="M-8 4l-4 3 4 3M8 4l4 3-4 3"
          fill="none"
          stroke="var(--game-blue)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </g>
  );
}
