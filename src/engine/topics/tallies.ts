import type { Level, NumberQuestion, Rng, TallyQuestion } from "../types.ts";
import { int, pick, shuffled, until, type Deal, randomDeal } from "../util.ts";
import { SETS } from "./graphs.ts";

/**
 * Tally charts, from the Year 2 statistics curriculum: read a tally, read a tally chart, and make
 * a tally by tapping in the marks — four upright and the fifth across.
 */
const lower = (s: string): string => s.toLowerCase();

export function tallies(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): NumberQuestion | TallyQuestion {
  const max = { buffalo: 10, capybara: 15, baboon: 25 }[level];
  const form = deal("form", {
    buffalo: ["single", "single", "chart", "make", "make"],
    capybara: ["single", "chart", "chart", "more", "make", "make"],
    baboon: ["chart", "more", "total", "make", "make", "count-make"],
  }[level]);

  if (form === "single") {
    const n = int(rng, 2, max);
    return { topic: "tallies", kind: "number", prompt: "What number does this tally show?", figure: { kind: "tally", categories: [""], icons: [""], counts: [n] }, answer: n };
  }
  if (form === "make") {
    const n = int(rng, 3, max);
    return { topic: "tallies", kind: "tally", prompt: `Make a tally to show ${n}.`, need: n };
  }
  if (form === "count-make") {
    // Count one kind of picture in a jumble, then tally it.
    const set = pick(rng, SETS).slice(0, 3);
    const counts = set.map(() => int(rng, 2, 8));
    const i = int(rng, 0, 2);
    return {
      topic: "tallies",
      kind: "tally",
      prompt: `Count the ${lower(set[i]!.name)}. Make a tally to show how many there are.`,
      figure: { kind: "pictures", categories: set.map((c) => c.name), icons: set.map((c) => c.icon), counts },
      need: counts[i]!,
    };
  }

  // A chart of four rows: "Our favourite fruit".
  const set = pick(rng, SETS).slice(0, 4);
  const counts = until(rng, (r) => set.map(() => int(r, 1, max)), (cs) => new Set(cs).size === cs.length);
  const figure = { kind: "tally" as const, categories: set.map((c) => c.name), icons: set.map((c) => c.icon), counts };
  const [i, j] = until(rng, (r) => shuffled(r, [0, 1, 2, 3]).slice(0, 2), ([a, b]) => counts[a]! > counts[b]!) as [number, number];
  const a = lower(set[i]!.name);
  const b = lower(set[j]!.name);
  const ask = (prompt: string, answer: number): NumberQuestion => ({ topic: "tallies", kind: "number", prompt, figure, answer });
  if (form === "more") return ask(`How many more ${a} than ${b} are there?`, counts[i]! - counts[j]!);
  if (form === "total") return ask(`How many ${a} and ${b} are there altogether?`, counts[i]! + counts[j]!);
  return ask(`How many ${a} are there?`, counts[i]!);
}
