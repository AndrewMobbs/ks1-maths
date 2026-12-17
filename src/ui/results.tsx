import { useState } from "preact/hooks";
import { answerText, grade, responseText } from "../engine/grade.ts";
import type { Level, Question, Response } from "../engine/types.ts";
import { Avatar } from "./avatar.tsx";
import { ClockFace, Clock } from "./clock.tsx";
import { FigureView, Parts } from "./figures.tsx";

export const PAGE_SIZE = 3;

/**
 * The end of a round: the score, and every miss again — the question, what was said, and what
 * was right — so a grown-up and the child can go through them together. A screen never
 * scrolls; misses come three to a page.
 */
export function Results({
  level,
  title,
  questions,
  said,
  onReplay,
  onHome,
}: {
  level: Level;
  title: string;
  questions: Question[];
  said: Response[];
  onReplay: () => void;
  onHome: () => void;
}) {
  const [page, setPage] = useState(0);
  const misses = questions.flatMap((q, i) => (grade(q, said[i]!) ? [] : [{ q, r: said[i]!, n: i + 1 }]));
  const score = questions.length - misses.length;
  const pages = Math.ceil(misses.length / PAGE_SIZE);
  const shown = misses.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const perfect = misses.length === 0;
  const message = perfect
    ? "Every one right!"
    : score / questions.length >= 0.8
      ? "Super work. Here are the ones to look at again."
      : "Good try. Let's look at these together.";

  return (
    <div class="results">
      <div class="results__head">
        <Avatar animal={level} size={110} />
        <div>
          <p class="results__title">{title}</p>
          <p class="results__score" data-testid="score">
            {score} out of {questions.length}
          </p>
          <p class={perfect ? "results__win" : "results__note"} data-testid={perfect ? "win" : "note"}>
            {message}
          </p>
        </div>
      </div>

      <div class="results__rows">
        {shown.map(({ q, r, n }) => (
          <div class="miss" data-testid="miss-row">
            <div class="miss__question">
              <span class="miss__n">{n}.</span> {q.prompt}
              {q.kind === "number" && q.before && <span class="miss__sum"> {q.before} ? {q.after ?? ""}</span>}
            </div>
            <MissPicture q={q} />
            <div class="miss__cell">
              <span class="miss__label">you said</span>
              {q.kind === "clock-draw" && r.kind === "clock-draw" ? (
                <ClockFace hourAngle={r.hourAngle} minuteAngle={r.minuteAngle} size={84} label="the clock you drew" />
              ) : (
                <span class="miss__said" data-testid="said">
                  {responseText(q, r)}
                </span>
              )}
            </div>
            <div class="miss__cell">
              <span class="miss__label">the answer</span>
              {q.kind === "clock-draw" && <Clock h={q.h} m={q.m} size={84} />}
              <span class="miss__right" data-testid="right">
                {answerText(q)}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div class="results__foot">
        {pages > 1 && (
          <div class="results__pages">
            {Array.from({ length: pages }, (_, i) => (
              <button type="button" class={i === page ? "page-dot page-dot--on" : "page-dot"} data-testid="page-dot" aria-label={`page ${i + 1}`} onClick={() => setPage(i)}>
                {i + 1}
              </button>
            ))}
          </div>
        )}
        <div class="results__actions">
          <button type="button" class="button" data-testid="replay" onClick={onReplay}>
            Play again
          </button>
          <button type="button" class="button button--ghost" data-testid="home" onClick={onHome}>
            Choose something else
          </button>
        </div>
      </div>
    </div>
  );
}

/** A small copy of what the question showed, when it showed a picture. */
function MissPicture({ q }: { q: Question }) {
  if (q.kind === "clock-read") return <Clock h={q.h} m={q.m} size={84} />;
  if (q.figure?.kind === "parts") return <Parts shape={q.figure.shape} parts={q.figure.parts} shaded={q.figure.shaded} size={84} />;
  const small = ["shape2d", "shape3d", "arrow", "gauge"];
  if ((q.kind === "number" && q.figure?.kind === "cuboid") || (q.figure && small.includes(q.figure.kind))) {
    return (
      <div class="miss__figure">
        <FigureView figure={q.figure} />
      </div>
    );
  }
  return <span />;
}
