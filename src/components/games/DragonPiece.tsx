import type { ReactNode } from "react";
import type { Cell } from "../../core/dragonGame";

interface DragonPieceProps {
  readonly cell: Cell;
  readonly kind: "body" | "head" | "treat" | "star" | "rock" | "effect";
  /** Size compared with one cell. */
  readonly scale?: number;
  readonly children?: ReactNode;
}

/** Anything placed on the field of Hungry Dragon; the cell may lie between two steps (NH-20). */
export function DragonPiece({
  cell,
  kind,
  scale = 1,
  children,
}: DragonPieceProps) {
  return (
    <span
      className="dragon-piece"
      data-kind={kind}
      aria-hidden="true"
      style={{
        // Each piece is one cell wide, so 100% is one cell.
        transform: `translate(${String(cell.x * 100)}%, ${String(cell.y * 100)}%) scale(${String(scale)})`,
      }}
    >
      {children}
    </span>
  );
}
