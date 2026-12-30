/** Number of sparks around the card. */
const SPARKS = 10;

/** A short burst of sparks over a card that was answered correctly. Decorative. */
export function AnswerBurst() {
  return (
    <span className="answer-burst" aria-hidden="true">
      {Array.from({ length: SPARKS }, (_, index) => (
        <span
          key={index}
          className="answer-spark"
          style={{ rotate: `${String((index * 360) / SPARKS)}deg` }}
        />
      ))}
    </span>
  );
}
