import type { GolfBoost, GolfHole } from "../../core/golfCourse";
import { moverBox } from "../../core/golfGame";
import { GolfFlag } from "./GolfFlag";
import { GolfMillArt } from "./GolfMillArt";

/** Arrows that point the way a strip pushes. */
function BoostArrows({ strip }: { readonly strip: GolfBoost }) {
  const angle = (Math.atan2(strip.push.x, -strip.push.y) * 180) / Math.PI;
  return [0.25, 0.75].map((share) => (
    <path
      key={share}
      d="M-3.5 2.5L0-2.5l3.5 5"
      transform={`translate(${String(strip.x + strip.width * share)} ${String(strip.y + strip.height / 2)}) rotate(${String(angle)})`}
      fill="none"
      stroke="var(--game-white)"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ));
}

interface GolfCourseArtProps {
  readonly hole: GolfHole;
  readonly machineMs: number;
}

/** Everything on a hole except the ball (NH-20). Decorative SVG. */
export function GolfCourseArt({ hole, machineMs }: GolfCourseArtProps) {
  return (
    <>
      {hole.sand.map(({ x, y, r }) => (
        <circle
          key={`${String(x)}-${String(y)}`}
          cx={x}
          cy={y}
          r={r}
          fill="var(--game-tile)"
          stroke="var(--game-basket)"
          strokeWidth="1"
        />
      ))}
      {hole.water.map(({ x, y, r }) => (
        <g key={`${String(x)}-${String(y)}`}>
          <circle
            cx={x}
            cy={y}
            r={r}
            fill="var(--game-blue)"
            stroke="var(--game-sky)"
            strokeWidth="1.5"
          />
          <text
            className="golf-duck"
            x={x}
            y={y + 4}
            fontSize="11"
            textAnchor="middle"
          >
            🦆
          </text>
        </g>
      ))}
      {hole.boosts.map((strip) => (
        <g key={strip.x}>
          <rect
            x={strip.x}
            y={strip.y}
            width={strip.width}
            height={strip.height}
            rx="2"
            fill="var(--game-orange)"
            opacity="0.85"
          />
          <BoostArrows strip={strip} />
        </g>
      ))}
      {hole.walls.map(({ x, y, width, height }) => (
        <rect
          key={`${String(x)}-${String(y)}`}
          x={x}
          y={y}
          width={width}
          height={height}
          fill="var(--game-basket)"
          stroke="var(--game-brown)"
          strokeWidth="1"
        />
      ))}
      {hole.bumpers.map(({ x, y, r }) => (
        <g key={`${String(x)}-${String(y)}`}>
          <circle
            cx={x}
            cy={y}
            r={r - 0.4}
            fill="var(--game-pink)"
            stroke="var(--game-ink)"
            strokeWidth="0.8"
          />
          <circle cx={x} cy={y} r={r * 0.5} fill="var(--game-yellow)" />
        </g>
      ))}
      <GolfFlag at={hole.cup} />
      {hole.movers.map((mover) => {
        const box = moverBox(mover, machineMs);
        return (
          <rect
            key={mover.x}
            x={box.x}
            y={box.y}
            width={box.width}
            height={box.height}
            rx="1"
            fill="var(--game-purple)"
            stroke="var(--game-ink)"
            strokeWidth="0.8"
          />
        );
      })}
      {hole.mills.map((mill) => (
        <GolfMillArt key={mill.x} mill={mill} machineMs={machineMs} />
      ))}
    </>
  );
}
