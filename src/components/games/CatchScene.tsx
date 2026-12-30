/** Sky, sun, clouds and hills behind the catch game (NH-11). Decorative. */
export function CatchScene() {
  return (
    <div className="catch-scene" aria-hidden="true">
      <svg viewBox="0 0 400 480" preserveAspectRatio="xMidYMax slice">
        <circle cx="330" cy="70" r="34" fill="var(--game-yellow)" />
        <circle
          cx="330"
          cy="70"
          r="48"
          fill="var(--game-yellow)"
          opacity="0.25"
        />
        <g className="catch-clouds" fill="var(--game-white)" opacity="0.9">
          <path d="M40 110a22 22 0 0 1 40-14 28 28 0 0 1 50 10 17 17 0 0 1 2 34H50a16 16 0 0 1-10-30z" />
          <path d="M230 190a16 16 0 0 1 30-10 21 21 0 0 1 37 8 13 13 0 0 1 1 25h-60a12 12 0 0 1-8-23z" />
        </g>
        <path
          d="M0 380c60-70 130-70 190-20 60-60 140-60 210 0v120H0z"
          fill="var(--game-hill)"
        />
        <path
          d="M0 440c90-40 180-30 230-10 60-20 120-20 170 0v50H0z"
          fill="var(--game-grass)"
        />
        <g fill="var(--game-white)">
          <circle cx="40" cy="455" r="4" />
          <circle cx="150" cy="462" r="4" />
          <circle cx="290" cy="456" r="4" />
          <circle cx="365" cy="464" r="4" />
        </g>
      </svg>
    </div>
  );
}
