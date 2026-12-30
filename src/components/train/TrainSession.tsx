import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  bossAfterAnswers,
  MAX_BOSS_WORDS,
  pickBossMascot,
} from "../../core/bossBattle";
import { cardDirection, termsFor } from "../../core/direction";
import {
  answerStreak,
  sessionProgress,
  type SessionState,
} from "../../core/session";
import type { TrophyId } from "../../core/trophyDefinitions";
import { AppErrorBoundary } from "../common/AppErrorBoundary";
import { Mascot } from "../common/Mascot";
import { GameOffer } from "../games/GameOffer";
import { isModalOpen } from "../common/modalOpen";
import { useActiveSet } from "../../hooks/useActiveSet";
import { useCardReactions } from "../../hooks/useCardReactions";
import { useBossPool } from "../../hooks/useBossPool";
import { useGameUnlockOffer } from "../../hooks/useGameUnlockOffer";
import { useGoalReward } from "../../hooks/useGoalReward";
import { useMascotSpeech } from "../../hooks/useMascotSpeech";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { useSettings } from "../../hooks/useSettings";
import { useTrophyCelebration } from "../../hooks/useTrophyCelebration";
import {
  useTrainingSession,
  type TrainingFocus,
} from "../../hooks/useTrainingSession";
import { useI18n, type MessageKey } from "../../i18n";
import { navigate, type TrainMode } from "../../router";
import type { AnswerResult, WordSet } from "../../types";
import "../common/common.css";
import { roundAt } from "../../core/matching";
import { AnswerBurst } from "./AnswerBurst";
import { BasicCard, type ModeCardProps } from "./BasicCard";
import { BossCard } from "./BossCard";
import { BossHud } from "./BossHud";
import { BossIntro } from "./BossIntro";
import { BossVictory } from "./BossVictory";
import { FlashCard } from "./FlashCard";
import { HangmanCard } from "./HangmanCard";
import { ListeningCard } from "./ListeningCard";
import { MatchingBoard } from "./MatchingBoard";
import { MODE_ICONS } from "./modeIcons";
import { QuizCard } from "./QuizCard";
import { ScrambleCard } from "./ScrambleCard";
import { SessionResult } from "./SessionResult";
import { SpeedCard } from "./SpeedCard";
import { SpeedHud } from "./SpeedHud";
import { SpeedSummary } from "./SpeedSummary";
import { TrueFalseCard } from "./TrueFalseCard";
import { WritingCard } from "./WritingCard";
import "./train.css";

interface TrainSessionProps {
  readonly title: MessageKey;
  readonly mode: TrainMode;
  /** "hardest" practises only the set's hardest words (FR-ST-2). */
  readonly focus?: TrainingFocus;
  /** Renders the card of a mode; defaults to the generic reveal-and-grade card. */
  readonly renderCard?: (props: ModeCardProps) => ReactNode;
}

interface ActiveSessionProps extends TrainSessionProps {
  readonly set: WordSet;
}

function defaultRenderCard(props: ModeCardProps): ReactNode {
  return <BasicCard {...props} />;
}

function renderFlashCard(props: ModeCardProps): ReactNode {
  return <FlashCard {...props} />;
}

function renderQuizCard(props: ModeCardProps): ReactNode {
  return <QuizCard {...props} />;
}
function renderWritingCard(props: ModeCardProps): ReactNode {
  return <WritingCard {...props} />;
}

function renderHangmanCard(props: ModeCardProps): ReactNode {
  return <HangmanCard {...props} />;
}

function renderScrambleCard(props: ModeCardProps): ReactNode {
  return <ScrambleCard {...props} />;
}

function renderListeningCard(props: ModeCardProps): ReactNode {
  return <ListeningCard {...props} />;
}
function renderBossCard(props: ModeCardProps): ReactNode {
  return <BossCard {...props} />;
}

function renderSpeedCard(props: ModeCardProps): ReactNode {
  return <SpeedCard {...props} />;
}

function renderTrueFalseCard(props: ModeCardProps): ReactNode {
  return <TrueFalseCard {...props} />;
}

/** Matching has its own board; the generic card is only a fallback. */
function cardRendererFor(mode: TrainMode): (props: ModeCardProps) => ReactNode {
  switch (mode) {
    case "flashcards":
      return renderFlashCard;
    case "writing":
      return renderWritingCard;
    case "quiz":
      return renderQuizCard;
    case "hangman":
      return renderHangmanCard;
    case "scramble":
      return renderScrambleCard;
    case "listening":
      return renderListeningCard;
    case "boss":
      return renderBossCard;
    case "speed":
      return renderSpeedCard;
    case "truefalse":
      return renderTrueFalseCard;
    case "matching":
      return defaultRenderCard;
  }
}

/** Fewest correct answers in a row that are worth showing. */
const MIN_STREAK = 2;
/** A wrong boss word comes back until it is solved, and a boss has a bounded number of words (NH-15). */
const BOSS_OPTIONS = { retryUntilCorrect: true, maxWords: MAX_BOSS_WORDS };
function ActiveSession({
  set,
  title,
  mode,
  focus = "all",
  renderCard = cardRendererFor(mode),
}: ActiveSessionProps) {
  const { t, tp } = useI18n();
  const { settings } = useSettings();
  const isBoss = mode === "boss";
  const isSpeed = mode === "speed";
  // Speed Round only: users who ask for less motion start in the no-timer variant, but can switch.
  const reducedMotion = useReducedMotion();
  const [practiceChoice, setPracticeChoice] = useState<boolean | null>(null);
  const practice = practiceChoice ?? reducedMotion;
  // Decided once, so a running fight keeps its pool while answers change the progress.
  const bossPool = useBossPool(set.id, focus === "all" ? undefined : focus);
  const {
    view,
    plannedCount,
    extraPractice,
    card,
    pool,
    rng,
    start,
    practiseMistakes,
    answer,
    answerRound,
    finish,
  } = useTrainingSession(
    set.id,
    undefined,
    isBoss ? (bossPool ?? "hardest") : focus,
    isBoss ? BOSS_OPTIONS : undefined,
  );
  const [bossMascot] = useState(() => pickBossMascot(settings.mascot, rng));
  const speech = useMascotSpeech();
  const { say, clear } = speech;
  const reactions = useCardReactions(speech);
  const { reset: resetReactions } = reactions;
  // The verdict on screen, tied to its card so it ends when the next one shows.
  const [verdict, setVerdict] = useState<{
    readonly session: SessionState;
    readonly result: AnswerResult;
  } | null>(null);
  const [newTrophies, setNewTrophies] = useState<readonly TrophyId[]>([]);
  useTrophyCelebration(view, mode, ({ perfect, unlocked }) => {
    setNewTrophies(unlocked);
    say(
      unlocked.length > 0
        ? "trophy"
        : perfect
          ? "sessionPerfect"
          : "sessionDone",
    );
  });
  const earnedByPerfect = useGameUnlockOffer(view, mode);
  const [earnedByGoal, setEarnedByGoal] = useState(false);
  useGoalReward(set.id, () => {
    setEarnedByGoal(true);
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const previousStatus = useRef(view.status);
  const running = view.status === "running";

  useEffect(() => {
    // The start panel greets the chosen mode; a running session only reacts to answers.
    if (view.status === "idle") {
      say("modeSelect");
    } else if (view.status === "running") {
      resetReactions();
      clear();
    }
  }, [view.status, say, clear, resetReactions]);

  useEffect(() => {
    // Keyboard and screen reader users land on the new phase's heading.
    if (previousStatus.current !== view.status) {
      // A mode card may already have focused its own control (e.g. the Writing input).
      const container = containerRef.current;
      if (!container?.contains(document.activeElement)) {
        container?.querySelector("h1")?.focus();
      }
      previousStatus.current = view.status;
    }
  }, [view.status]);

  useEffect(() => {
    if (!running) {
      return;
    }
    // Progress is saved after every answer, so leaving needs no confirmation (FR-TRN-6).
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isModalOpen()) {
        navigate({ name: "train" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [running]);

  if (view.status === "finished") {
    return (
      <div ref={containerRef}>
        <SessionResult
          session={view.session}
          durationMs={view.durationMs}
          onPractiseMistakes={practiseMistakes}
          onPractiseAgain={start}
          speech={speech}
          banner={isBoss ? <BossVictory mascot={bossMascot} /> : undefined}
          newTrophies={newTrophies}
          scoreSummary={
            isSpeed ? (
              <SpeedSummary
                setId={set.id}
                answers={view.session.answers}
                timed={!practice}
              />
            ) : undefined
          }
        >
          {(earnedByPerfect || earnedByGoal) && (
            <GameOffer reason={earnedByPerfect ? "perfect" : "goal"} />
          )}
        </SessionResult>
      </div>
    );
  }

  if (view.status === "idle" || card === null) {
    return (
      <div ref={containerRef} className="session-start">
        <h1 tabIndex={-1}>
          <span className="mode-emoji" aria-hidden="true">
            {MODE_ICONS[mode]}
          </span>
          {t(title)}
        </h1>
        <p>{set.name}</p>
        <p>{tp("train.session.size", plannedCount)}</p>
        {extraPractice && <p>{t("train.session.extra")}</p>}
        {isBoss && bossPool !== null && (
          <BossIntro setId={set.id} pool={bossPool} />
        )}
        {isSpeed && (
          <>
            <p>{t("train.speed.intro")}</p>
            <label className="speed-practice">
              <input
                type="checkbox"
                checked={practice}
                onChange={(event) => {
                  setPracticeChoice(event.target.checked);
                }}
              />
              {t("train.speed.practice")}
            </label>
          </>
        )}
        {plannedCount === 0 ? (
          <p>
            {focus === "mistakes"
              ? t("train.session.noMistakes")
              : t("train.session.noHardWords")}
          </p>
        ) : (
          <button type="button" className="button" onClick={start}>
            {t("train.session.start")}
          </button>
        )}
        <Mascot speech={speech} />
      </div>
    );
  }

  const { answered, total } = sessionProgress(view.session);
  const { position } = view.session;
  const shownResult = verdict?.session === view.session ? verdict.result : null;
  // What is on screen counts right away, before the player moves on to the next card.
  const { answers } = view.session;
  const shownAnswers =
    shownResult === null ? answers : [...answers, shownResult];
  const streak = answerStreak(shownAnswers);
  const boss = bossAfterAnswers(total, shownAnswers);
  const direction = cardDirection(mode, card.isRepeat, view.direction);
  const terms = termsFor(card.pair, direction);
  return (
    <div ref={containerRef} className="session">
      <div className="session-header">
        <h1 tabIndex={-1}>
          <span className="mode-emoji" aria-hidden="true">
            {MODE_ICONS[mode]}
          </span>
          {t(title)}
        </h1>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => {
            navigate({ name: "train" });
          }}
        >
          {t("train.session.quit")}
        </button>
      </div>
      <div className="session-progress">
        <progress
          aria-label={t("train.session.progressLabel")}
          max={total}
          value={answered}
        />
        <span>{t("train.session.progress", { done: answered, total })}</span>
        {card.isRepeat && (
          <span className="session-repeat">{t("train.session.repeat")}</span>
        )}
        {!isSpeed && streak >= MIN_STREAK && (
          // A new key restarts the pop for every further answer.
          <span key={streak} className="session-streak">
            <span aria-hidden="true">🔥 </span>
            {t("train.session.streak", { count: streak })}
          </span>
        )}
      </div>
      {isBoss && (
        <BossHud
          boss={boss}
          change={
            boss.hp - bossAfterAnswers(total, shownAnswers.slice(0, -1)).hp
          }
          mascot={bossMascot}
          lastResult={shownAnswers.at(-1) ?? null}
          answerCount={shownAnswers.length}
        />
      )}
      {isSpeed && (
        <SpeedHud
          startedAt={view.startedAt}
          timed={!practice}
          answers={view.session.answers}
          onTimeUp={finish}
        />
      )}
      <AppErrorBoundary>
        <div
          key={position}
          className="session-stage"
          data-mode={mode}
          data-verdict={shownResult ?? undefined}
        >
          {shownResult === "correct" && !reducedMotion && <AnswerBurst />}
          {mode === "matching" ? (
            // A matching screen covers a whole round, so it answers several words at once.
            <MatchingBoard
              set={set}
              pairs={roundAt(
                view.session.queue.map((queued) => queued.pair),
                view.session.position,
              )}
              rng={rng}
              onComplete={(results) => {
                reactions.onRound(results);
                answerRound(results);
              }}
            />
          ) : (
            renderCard({
              card,
              set,
              direction,
              terms,
              pool,
              rng,
              onVerdict: (result) => {
                setVerdict({ session: view.session, result });
                reactions.onVerdict(position, result);
              },
              onAnswer: (result, options) => {
                reactions.onAnswer(
                  position,
                  result,
                  options?.overridden === true,
                );
                answer(result, options);
              },
            })
          )}
        </div>
      </AppErrorBoundary>
      <Mascot placement="corner" speech={speech} />
    </div>
  );
}

/**
 * Shared shell of all training modes: start panel, running session with a
 * progress bar and quit, and the end screen (FR-TRN-*). Renders only the title
 * until the active set is known; `TrainGate` handles the missing-set cases.
 */
export function TrainSession(props: TrainSessionProps) {
  const { t } = useI18n();
  const { activeSet } = useActiveSet();

  if (activeSet === null) {
    return <h1 tabIndex={-1}>{t(props.title)}</h1>;
  }
  return <ActiveSession key={activeSet.id} set={activeSet} {...props} />;
}
