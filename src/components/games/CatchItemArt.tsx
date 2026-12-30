import type { ReactNode } from "react";
import type { ItemKind } from "../../core/catchGame";

const LEAF = (
  <path d="M25 12c2-6 8-8 13-7-1 6-6 9-13 7z" fill="var(--game-green)" />
);
const STEM = (
  <path
    d="M24 15c0-4 0-6 2-9"
    fill="none"
    stroke="var(--game-brown)"
    strokeWidth="3"
    strokeLinecap="round"
  />
);

/** An apple in any colour; the golden one gets its own sparkles. */
function apple(fill: string): ReactNode {
  return (
    <>
      <path
        d="M24 15c-6-5-18-2-18 11 0 11 8 19 13 19 2 0 3-1 5-1s3 1 5 1c5 0 13-8 13-19 0-13-12-16-18-11z"
        fill={fill}
        stroke="var(--game-ink)"
        strokeWidth="2"
      />
      <path
        d="M12 24c0-4 2-6 5-7"
        fill="none"
        stroke="var(--game-white)"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.8"
      />
      {STEM}
      {LEAF}
    </>
  );
}

const GRAPES: readonly (readonly [number, number])[] = [
  [14, 20],
  [24, 19],
  [34, 20],
  [19, 28],
  [29, 28],
  [24, 37],
];

/** Drawings of the falling items, all in a 48 by 48 box. */
const ART: Readonly<Record<ItemKind, ReactNode>> = {
  apple: apple("var(--game-red)"),
  golden: (
    <>
      {apple("var(--game-yellow)")}
      <path
        d="M6 8l1.5 4L12 13.5l-4.5 1.5L6 19l-1.5-4L0 13.5 4.5 12zM42 34l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"
        fill="var(--game-white)"
        stroke="var(--game-orange)"
      />
    </>
  ),
  pear: (
    <>
      <path
        d="M24 11c-6 0-7 5-8 10-2 5-7 8-7 14 0 7 7 10 15 10s15-3 15-10c0-6-5-9-7-14-1-5-2-10-8-10z"
        fill="var(--game-lime)"
        stroke="var(--game-ink)"
        strokeWidth="2"
      />
      <path
        d="M15 33c0-3 2-5 4-7"
        fill="none"
        stroke="var(--game-white)"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.8"
      />
      <path
        d="M24 12c0-4 0-5 2-8"
        fill="none"
        stroke="var(--game-brown)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  ),
  orange: (
    <>
      <circle
        cx="24"
        cy="28"
        r="17"
        fill="var(--game-orange)"
        stroke="var(--game-ink)"
        strokeWidth="2"
      />
      <path
        d="M13 26c1-4 4-7 8-8"
        fill="none"
        stroke="var(--game-white)"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.8"
      />
      <path d="M24 12c2-6 8-8 13-7-1 6-6 9-13 7z" fill="var(--game-green)" />
    </>
  ),
  grapes: (
    <>
      {STEM}
      {GRAPES.map(([cx, cy]) => (
        <circle
          key={`${String(cx)}-${String(cy)}`}
          cx={cx}
          cy={cy}
          r="7"
          fill="var(--game-purple)"
          stroke="var(--game-ink)"
          strokeWidth="2"
        />
      ))}
      {LEAF}
    </>
  ),
  bomb: (
    <>
      <path
        d="M31 14c2-6 6-7 10-5"
        fill="none"
        stroke="var(--game-brown)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        className="catch-spark"
        d="M42 2l1.5 4 4 .5-3 3 1 4-3.5-2-3.5 2 1-4-3-3 4-.5z"
        fill="var(--game-yellow)"
        stroke="var(--game-red)"
      />
      <circle
        cx="22"
        cy="29"
        r="16"
        fill="var(--game-ink)"
        stroke="var(--game-white)"
        strokeWidth="2"
      />
      {/* An angry face makes "avoid me" clear without relying on colour. */}
      <path
        d="M13 23l7 4M31 23l-7 4M16 37c3-4 9-4 12 0"
        fill="none"
        stroke="var(--game-white)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="17" cy="29" r="2" fill="var(--game-red)" />
      <circle cx="27" cy="29" r="2" fill="var(--game-red)" />
    </>
  ),
  magnet: (
    <>
      <circle cx="24" cy="24" r="22" fill="var(--game-white)" opacity="0.85" />
      <path
        d="M11 10v15a13 13 0 0 0 26 0V10h-8v15a5 5 0 0 1-10 0V10z"
        fill="var(--game-red)"
        stroke="var(--game-ink)"
        strokeWidth="2"
      />
      <path
        d="M11 10h8v6h-8zM29 10h8v6h-8z"
        fill="var(--game-sky)"
        stroke="var(--game-ink)"
        strokeWidth="2"
      />
    </>
  ),
  clock: (
    <>
      <circle
        cx="24"
        cy="26"
        r="18"
        fill="var(--game-white)"
        stroke="var(--game-blue)"
        strokeWidth="5"
      />
      <path
        d="M24 15v11l8 5M20 3h8"
        fill="none"
        stroke="var(--game-ink)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  ),
  heart: (
    <path
      d="M24 43C10 33 4 26 4 17 4 6 18 3 24 13 30 3 44 6 44 17c0 9-6 16-20 26z"
      fill="var(--game-pink)"
      stroke="var(--game-white)"
      strokeWidth="3"
    />
  ),
};

/** Drawing of one falling item (NH-11). Decorative: the field has its own label. */
export function CatchItemArt({ kind }: { readonly kind: ItemKind }) {
  return (
    <svg className="catch-item-art" viewBox="0 0 48 48" aria-hidden="true">
      {ART[kind]}
    </svg>
  );
}
