import { useEffect, useRef, useState } from "preact/hooks";
import { answerText, grade } from "../engine/grade.ts";
import type { Level, Question, Response } from "../engine/types.ts";
import { AnswerInput, NumberPad, usesPad, type Key, type KeyBus } from "./answers.tsx";
import { Avatar } from "./avatar.tsx";
import type { AvatarHandle } from "./avatar-runtime.ts";
import { Clock } from "./clock.tsx";
import { SceneView } from "./figures2.tsx";
import { Fireworks, FIREWORKS_MS } from "./fireworks.tsx";

/** How long the card waits after a right answer: the animal's 1550ms gesture, and a breath. */
export const BEAT_RIGHT_MS = 1700;

type Phase = "asking" | "right" | "wrong" | "full-marks";

/**
 * One round, one question at a time. The animal for the chosen level sits beside the answer
 * and answers back the moment the child checks: pleased for a right answer, a little sad for a
 * wrong one. A right answer moves on by itself after the gesture; a wrong one shows the right
 * answer and waits for "Next", because a young child needs time to look at it.
 */
export function Play({
  level,
  title,
  questions,
  onDone,
  onExit,
}: {
  level: Level;
  title: string;
  questions: Question[];
  onDone: (said: Response[]) => void;
  onExit: () => void;
}) {
  const [said, setSaid] = useState<Response[]>([]);
  const [draft, setDraft] = useState<Response | null>(null);
  const [phase, setPhase] = useState<Phase>("asking");
  const keys: KeyBus = useRef<((k: Key) => void) | null>(null);
  const avatar = useRef<AvatarHandle | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const index = said.length;
  const question = questions[index];
  // The answer area that renders below claims the keys if it takes digits; nothing else may.
  keys.current = null;

  useEffect(() => () => clearTimeout(timer.current), []);

  const advance = (response: Response): void => {
    const next = [...said, response];
    setPhase("asking");
    setDraft(null);
    if (next.length >= questions.length) onDone(next);
    else setSaid(next);
  };

  const check = (): void => {
    if (phase !== "asking" || !draft || !question) return;
    const right = grade(question, draft);
    if (right) avatar.current?.correct();
    else avatar.current?.incorrect();
    // The last answer right, and every one before it: fireworks before the results.
    const fullMarks = right && index === questions.length - 1 && questions.every((q, i) => i >= index || grade(q, said[i]!));
    setPhase(fullMarks ? "full-marks" : right ? "right" : "wrong");
    if (right) {
      const response = draft;
      timer.current = setTimeout(() => advance(response), fullMarks ? FIREWORKS_MS : BEAT_RIGHT_MS);
    }
  };

  const next = (): void => {
    if (phase === "wrong" && draft) advance(draft);
  };

  // A laptop has a keyboard: digits, backspace, and Enter to check or go on.
  const onKeyDown = useRef<(e: KeyboardEvent) => void>(() => {});
  onKeyDown.current = (e: KeyboardEvent): void => {
    if (/^[0-9]$/.test(e.key)) keys.current?.(e.key as Key);
    else if (e.key === "Backspace") keys.current?.("back");
    else if (e.key === "Enter") {
      e.preventDefault();
      if (phase === "wrong") next();
      else check();
    } else return;
  };
  useEffect(() => {
    const listener = (e: KeyboardEvent): void => onKeyDown.current(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  if (!question) return null;
  const locked = phase !== "asking";
  const marks = questions.map((q, i) => (i < said.length ? grade(q, said[i]!) : null));

  return (
    <div class="play">
      <header class="play__header">
        <span class="play__title">{title}</span>
        <span class="dots" data-testid="dots">
          {marks.map((m, i) => (
            <span class={`dot${m === true ? " dot--right" : m === false ? " dot--wrong" : ""}${i === index ? " dot--now" : ""}`} />
          ))}
        </span>
        <span class="play__count" data-testid="count">
          {index + 1} of {questions.length}
        </span>
        <button type="button" class="button button--exit" data-testid="exit" onClick={onExit}>
          Stop
        </button>
      </header>

      <div class="play__body">
        <section class="card" data-testid="card" data-kind={question.kind} data-topic={question.topic}>
          <p class="card__prompt" data-testid="prompt">
            <span class="card__number">{index + 1}.</span> {question.prompt}
          </p>
          {question.scene && <SceneView scene={question.scene} />}
          <div class={`card__answer${locked ? " card__answer--locked" : ""}`}>
            <AnswerInput key={index} question={question} locked={locked} onChange={setDraft} keys={keys} />
          </div>
          {phase === "wrong" && (
            <div class="reveal" data-testid="reveal">
              <span class="reveal__label">The answer is</span>
              {question.kind === "clock-draw" && <Clock h={question.h} m={question.m} size={110} />}
              <span class="reveal__answer" data-testid="reveal-answer">
                {answerText(question)}
              </span>
            </div>
          )}
        </section>

        <aside class="side">
          {/* At full marks the animal leaves the side for the celebration. It is taken out, not
              hidden: the two copies share the artists' ids, and a grin is clipped by the first
              mouth in the page with its id. The space stays, so nothing moves under the overlay. */}
          {phase === "full-marks" ? (
            <span class="avatar" style={{ width: "150px", height: "150px" }} />
          ) : (
            <Avatar
              animal={level}
              size={150}
              idle
              register={(h) => {
                avatar.current = h;
              }}
            />
          )}
          {usesPad(question) && <NumberPad disabled={locked} onKey={(k) => keys.current?.(k)} />}
          {phase === "wrong" ? (
            <button type="button" class="button button--go" data-testid="next" onClick={next}>
              Next →
            </button>
          ) : (
            <button
              type="button"
              class={`button button--go${phase === "right" || phase === "full-marks" ? " button--well-done" : ""}`}
              data-testid="check"
              disabled={!draft || phase !== "asking"}
              onClick={check}
            >
              {phase === "right" || phase === "full-marks" ? "Well done!" : "Check"}
            </button>
          )}
        </aside>
      </div>
      {phase === "full-marks" && (
        <Fireworks>
          <Avatar animal={level} size={200} idle register={(h) => h.delighted()} />
        </Fireworks>
      )}
    </div>
  );
}
