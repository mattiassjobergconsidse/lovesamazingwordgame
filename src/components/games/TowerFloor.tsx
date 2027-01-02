import { FLOOR_HEIGHT, type TowerBlock } from "../../core/towerGame";

const COLOURS = [
  "var(--game-blue)",
  "var(--game-purple)",
  "var(--game-pink)",
  "var(--game-orange)",
  "var(--game-yellow)",
  "var(--game-green)",
] as const;

/** Space one window takes, including the wall around it. */
const WINDOW_SPACE = 6.5;
const WINDOW_SIZE = 3.6;

interface TowerFloorProps {
  readonly block: TowerBlock;
  /** Chooses the colour, so a block keeps it when it lands. */
  readonly floor: number;
  /** Top edge in field units. */
  readonly y: number;
}

/** One floor of the tower with as many windows as fit (NH-20). Decorative SVG. */
export function TowerFloor({ block, floor, y }: TowerFloorProps) {
  const left = block.x - block.width / 2;
  const windows = Math.floor(block.width / WINDOW_SPACE);
  const gap = block.width / Math.max(1, windows);
  return (
    <>
      <rect
        x={left}
        y={y}
        width={block.width}
        height={FLOOR_HEIGHT}
        rx={Math.min(1.5, block.width / 2)}
        fill={COLOURS[floor % COLOURS.length]}
        stroke="var(--game-ink)"
        strokeWidth="0.8"
      />
      <rect
        x={left + 0.4}
        y={y + 0.4}
        width={Math.max(0, block.width - 0.8)}
        height="1.8"
        rx="0.9"
        fill="var(--game-white)"
        opacity="0.4"
      />
      {Array.from({ length: windows }, (_, index) => (
        <rect
          key={index}
          x={left + gap * (index + 0.5) - WINDOW_SIZE / 2}
          y={y + 3.6}
          width={WINDOW_SIZE}
          height="4"
          rx="0.8"
          fill="var(--game-sky-light)"
          stroke="var(--game-ink)"
          strokeWidth="0.5"
        />
      ))}
    </>
  );
}
