import type { GolfMill } from "../../core/golfCourse";
import { BLADE_RADIUS, millTips } from "../../core/golfGame";

const COLOURS = [
  "var(--game-red)",
  "var(--game-yellow)",
  "var(--game-blue)",
  "var(--game-white)",
] as const;

interface GolfMillArtProps {
  readonly mill: GolfMill;
  readonly machineMs: number;
}

/** A windmill, drawn exactly as thick as what the ball bounces off (NH-20). */
export function GolfMillArt({ mill, machineMs }: GolfMillArtProps) {
  return (
    <g strokeLinecap="round">
      {millTips(mill, machineMs).map((tip, index) => (
        <g key={index}>
          <line
            x1={mill.x}
            y1={mill.y}
            x2={tip.x}
            y2={tip.y}
            stroke="var(--game-ink)"
            strokeWidth={BLADE_RADIUS * 2 + 0.8}
          />
          <line
            x1={mill.x}
            y1={mill.y}
            x2={tip.x}
            y2={tip.y}
            stroke={COLOURS[index]}
            strokeWidth={BLADE_RADIUS * 2 - 0.4}
          />
        </g>
      ))}
      <circle
        cx={mill.x}
        cy={mill.y}
        r="2.8"
        fill="var(--game-orange)"
        stroke="var(--game-ink)"
        strokeWidth="0.8"
      />
    </g>
  );
}
