import { render } from "preact";
import { useRef, useState } from "preact/hooks";
import { buildRound, topic } from "../engine/paper.ts";
import { grade } from "../engine/grade.ts";
import { rngFromSeed } from "../engine/rng.ts";
import type { Level, Mode, Question, Response } from "../engine/types.ts";
import { Play } from "./play.tsx";
import { loadProgress, recordRound, saveProgress, type Progress } from "./progress-store.ts";
import { Results } from "./results.tsx";
import { LEVEL_INFO, Splash } from "./splash.tsx";

interface Round {
  level: Level;
  mode: Mode;
  questions: Question[];
  said: Response[] | null;
  /** Bumped per round so a replay mounts a fresh play screen. */
  id: number;
}

const titleOf = (level: Level, mode: Mode): string =>
  `${LEVEL_INFO[level].name} · ${mode.kind === "exam" ? "Practice paper" : topic(mode.topic).name}`;

/** Three screens in local state: choose, play, results. */
export function App({ seed = Date.now() }: { seed?: number }) {
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  const [round, setRound] = useState<Round | null>(null);
  const nextSeed = useRef(seed);

  const start = (mode: Mode, level = progress.level): void => {
    const questions = buildRound(mode, level, rngFromSeed(nextSeed.current++));
    setRound({ level, mode, questions, said: null, id: nextSeed.current });
  };

  const chooseLevel = (level: Level): void => {
    const next = { ...progress, level };
    saveProgress(next);
    setProgress(next);
  };

  const finish = (said: Response[]): void => {
    if (!round) return;
    const score = round.questions.filter((q, i) => grade(q, said[i]!)).length;
    const next = recordRound(loadProgress(), round.level, round.mode, score, round.questions.length);
    saveProgress(next);
    setProgress(next);
    setRound({ ...round, said });
  };

  return (
    <div class="app">
      {!round && <Splash progress={progress} onLevel={chooseLevel} onStart={(mode) => start(mode)} />}
      {round && !round.said && (
        <Play key={round.id} level={round.level} title={titleOf(round.level, round.mode)} questions={round.questions} onDone={finish} onExit={() => setRound(null)} />
      )}
      {round && round.said && (
        <Results
          level={round.level}
          title={titleOf(round.level, round.mode)}
          questions={round.questions}
          said={round.said}
          onReplay={() => start(round.mode, round.level)}
          onHome={() => setRound(null)}
        />
      )}
    </div>
  );
}

/** `?seed=7` makes the papers reproducible: for the grown-up, and for the smoke test. */
export function seedFromSearch(search: string): number | null {
  const raw = new URLSearchParams(search).get("seed");
  if (raw === null || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

const root = typeof document !== "undefined" ? document.getElementById("root") : null;
if (root) render(<App seed={seedFromSearch(globalThis.location?.search ?? "") ?? Date.now()} />, root);
