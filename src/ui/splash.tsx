import { blurbFor, TOPICS } from "../engine/paper.ts";
import { EXAM_LENGTH, LEVELS, TOPIC_ROUND_LENGTH, type Level, type Mode } from "../engine/types.ts";
import { Avatar } from "./avatar.tsx";
import { bestFor, type Progress } from "./progress-store.ts";

export const LEVEL_INFO: Record<Level, { name: string; blurb: string }> = {
  buffalo: { name: "Buffalo", blurb: "Easy" },
  capybara: { name: "Capybara", blurb: "Medium" },
  baboon: { name: "Baboon", blurb: "Hard — end of Year 2" },
};

/**
 * Screen 1. Pick an animal — that is the difficulty — then either the practice paper (twenty
 * questions, every kind) or a dozen of one kind. Each tile shows the best score so far at the
 * chosen level, for the grown-up.
 */
export function Splash({
  progress,
  onLevel,
  onStart,
}: {
  progress: Progress;
  onLevel: (level: Level) => void;
  onStart: (mode: Mode) => void;
}) {
  const level = progress.level;
  /**
   * Like the clock game's level cards: a tile nobody has tried is plain white; tried, it has an
   * orange border and the best score so far; every question right, a green border and a sparkle.
   * All of it is for the chosen animal only.
   */
  const state = (mode: Mode): { cls: string; state: "new" | "tried" | "won"; text: string } => {
    const b = bestFor(progress, level, mode);
    if (!b) return { cls: "", state: "new", text: "" };
    if (b.best === b.of) return { cls: " mode--won", state: "won", text: `✨ ${b.best}/${b.of}` };
    return { cls: " mode--tried", state: "tried", text: `${b.best}/${b.of}` };
  };
  const tile = (mode: Mode, extra: string, name: string, blurb: string) => {
    const s = state(mode);
    return (
      <button
        type="button"
        class={`mode${extra}${s.cls}`}
        data-testid="mode"
        data-mode={mode.kind === "exam" ? "exam" : mode.topic}
        data-state={s.state}
        onClick={() => onStart(mode)}
      >
        <span class="mode__name">{name}</span>
        <span class="mode__blurb">{blurb}</span>
        <span class="mode__best" data-testid="best">
          {s.text}
        </span>
      </button>
    );
  };
  return (
    <div class="splash">
      <h1 class="splash__title">Maths practice</h1>
      <div class="splash__levels" role="radiogroup" aria-label="difficulty">
        {LEVELS.map((id) => (
          <button
            type="button"
            role="radio"
            aria-checked={id === level}
            class={`level${id === level ? " level--on" : ""}`}
            data-testid="level"
            data-level={id}
            onClick={() => onLevel(id)}
          >
            <Avatar animal={id} size={64} />
            <span class="level__text">
              <span class="level__name">{LEVEL_INFO[id].name}</span>
              <span class="level__blurb">{LEVEL_INFO[id].blurb}</span>
            </span>
          </button>
        ))}
      </div>

      <div class="splash__modes">
        {tile({ kind: "exam" }, " mode--exam", "Practice paper", `${EXAM_LENGTH} questions, a mix of every kind`)}
        {TOPICS.map((t) => tile({ kind: "topic", topic: t.id }, "", t.name, blurbFor(t, level)))}
      </div>
      <p class="splash__foot">
        Each kind on its own is {TOPIC_ROUND_LENGTH[level]} questions for {LEVEL_INFO[level].name}.
      </p>
    </div>
  );
}
