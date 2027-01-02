import type { BubbleColour, Shot } from "../../core/bubbleGame";

/** Every colour has a shape too, so the bubbles can be told apart without seeing colours. */
const LOOKS: Readonly<
  Record<BubbleColour, { readonly fill: string; readonly shape: string }>
> = {
  0: {
    fill: "var(--game-red)",
    shape: "M0 1.1C-1.8-.3-1-1.3 0-.5 1-1.3 1.8-.3 0 1.1z",
  },
  1: { fill: "var(--game-yellow)", shape: "M0-1.2L1.2.9H-1.2z" },
  2: { fill: "var(--game-blue)", shape: "M-.9-.9H.9V.9H-.9z" },
  3: { fill: "var(--game-green)", shape: "M0-1.3L1.1 0 0 1.3-1.1 0z" },
  4: {
    fill: "var(--game-purple)",
    shape: "M-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0z",
  },
};

const RAINBOW: readonly string[] = [
  "var(--game-red)",
  "var(--game-orange)",
  "var(--game-yellow)",
  "var(--game-green)",
  "var(--game-blue)",
  "var(--game-purple)",
];

interface BubbleArtProps {
  readonly shot: Shot;
  /** Centre in field units. */
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/** One bubble of Bubble Pop (NH-20). Decorative SVG. */
export function BubbleArt({ shot, x, y, r }: BubbleArtProps) {
  return (
    <g transform={`translate(${String(x)} ${String(y)}) scale(${String(r)})`}>
      {shot === "rainbow" ? (
        RAINBOW.map((fill, index) => (
          <circle key={fill} r={0.95 - index * 0.15} fill={fill} />
        ))
      ) : (
        <circle r="0.95" fill={LOOKS[shot].fill} />
      )}
      <circle
        r="0.92"
        fill="none"
        stroke="var(--game-ink)"
        strokeWidth="0.1"
        opacity="0.7"
      />
      {shot !== "rainbow" && (
        <path
          d={LOOKS[shot].shape}
          transform="scale(0.42)"
          fill="var(--game-white)"
          opacity="0.85"
        />
      )}
      <ellipse
        cx="-0.35"
        cy="-0.5"
        rx="0.3"
        ry="0.17"
        transform="rotate(-35 -0.35 -0.5)"
        fill="var(--game-white)"
        opacity="0.8"
      />
    </g>
  );
}
