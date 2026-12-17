import type { Level, NumberQuestion, Rng } from "../types.ts";
import { int, pick, type Deal, randomDeal } from "../util.ts";

/**
 * Multiplication and division, from the Year 2 curriculum: the 2, 5 and 10 times tables, dividing by them, arrays, doubling and halving. Baboon
 * reaches a little further: the 3 times table and a missing number, as an able Year 2 might.
 */
type Form = "times" | "divide" | "missing" | "array" | "double" | "half";

const FORMS: Record<Level, Form[]> = {
  buffalo: ["times", "array", "array", "double", "double", "half"],
  capybara: ["times", "times", "divide", "array", "double", "half"],
  baboon: ["times", "times", "divide", "divide", "missing", "array", "double", "half"],
};

const q = (prompt: string, answer: number, before?: string, after?: string): NumberQuestion => ({
  topic: "times-tables",
  kind: "number",
  prompt,
  before,
  after,
  answer,
});

export function timesTables(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): NumberQuestion {
  const table = (): number =>
    deal("table", level === "buffalo" ? [2, 10] : level === "capybara" ? [2, 5, 10] : [2, 5, 10, 2, 5, 10, 3]);
  const upTo = { buffalo: 5, capybara: 10, baboon: 12 }[level];

  switch (deal("form", FORMS[level])) {
    case "times": {
      const t = table();
      const n = int(rng, 1, upTo);
      return rng() < 0.5 ? q("Work out the answer.", t * n, `${n} × ${t} =`) : q("Work out the answer.", t * n, `${t} × ${n} =`);
    }
    case "divide": {
      const t = table();
      const n = int(rng, 1, upTo);
      return q("Work out the answer.", n, `${t * n} ÷ ${t} =`);
    }
    case "missing": {
      const t = table();
      const n = int(rng, 2, upTo);
      return q("Work out the missing number.", n, `${t} ×`, `= ${t * n}`);
    }
    case "array": {
      const cols = level === "buffalo" ? pick(rng, [2, 5, 10]) : table();
      const rows = int(rng, 2, level === "buffalo" ? 4 : 5);
      return {
        ...q(`There are ${rows} rows of ${cols} dots. How many dots are there altogether?`, rows * cols, undefined, "dots"),
        figure: { kind: "array", rows, cols },
      };
    }
    case "double": {
      const n = level === "buffalo" ? int(rng, 1, 10) : level === "capybara" ? int(rng, 6, 20) : pick(rng, [int(rng, 11, 25), int(rng, 3, 9) * 5]);
      return q(`What is double ${n}?`, n * 2);
    }
    case "half": {
      const n = level === "buffalo" ? int(rng, 1, 10) : level === "capybara" ? int(rng, 5, 20) : pick(rng, [int(rng, 11, 45), int(rng, 3, 9) * 10]);
      return q(`What is half of ${n * 2}?`, n);
    }
  }
}
