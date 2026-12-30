import type { CSSProperties } from "react";

const PIECES = 36;
const COLOURS = 6;

/**
 * Spreads the pieces evenly but irregularly. Multiplying by a number coprime to
 * the modulus looks random while keeping the render pure.
 */
function pieceStyle(index: number): CSSProperties {
  return {
    left: `${String((index * 37) % 100)}%`,
    animationDelay: `${String((index * 53) % 900)}ms`,
    animationDuration: `${String(1800 + ((index * 71) % 1200))}ms`,
  };
}

/** Decorative confetti rain over the result of a mini-game (NH-11). */
export function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: PIECES }, (_, index) => (
        <span
          key={index}
          className="confetti-piece"
          data-colour={index % COLOURS}
          style={pieceStyle(index)}
        />
      ))}
    </div>
  );
}
