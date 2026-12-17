import type { Level, NumberQuestion, Rng } from "../types.ts";
import { MINUS, int, pick, until, type Deal, randomDeal } from "../util.ts";

/**
 * Adding and taking away: sums and differences written out, a missing number, and "What is 5
 * more than 97?".
 */
type Form = "add" | "sub" | "missing-add" | "missing-sub" | "more" | "less";

const FORMS: Record<Level, Form[]> = {
  buffalo: ["add", "add", "sub", "sub", "missing-add", "more"],
  capybara: ["add", "add", "sub", "sub", "missing-add", "missing-sub", "more", "less"],
  baboon: ["add", "add", "add", "sub", "sub", "sub", "missing-add", "missing-sub", "more", "less"],
};

const crossesTen = (a: number, b: number): boolean => (a % 10) + (b % 10) >= 10;
const borrows = (a: number, b: number): boolean => a % 10 < b % 10;

export function arithmetic(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): NumberQuestion {
  const form = deal("form", FORMS[level]);
  const q = (before: string, answer: number, after = ""): NumberQuestion => ({
    topic: "arithmetic",
    kind: "number",
    prompt: "Work out the answer.",
    before,
    after: after || undefined,
    answer,
  });

  switch (form) {
    case "add": {
      const [a, b] = addends(level, rng);
      return q(`${a} + ${b} =`, a + b);
    }
    case "sub": {
      const [a, b] = subtraction(level, rng);
      return q(`${a} ${MINUS} ${b} =`, a - b);
    }
    case "missing-add": {
      // 9 + [ ] = 15
      // Baboon: mostly within 20, like 14 − [ ] = 6; sometimes up to a whole ten.
      const total = level === "buffalo" ? int(rng, 5, 10) : level === "capybara" || rng() < 0.7 ? int(rng, 11, 20) : int(rng, 3, 9) * 10;
      const a = int(rng, 1, total - 1);
      return q(`${a} +`, total - a, `= ${total}`);
    }
    case "missing-sub": {
      // 14 − [ ] = 6
      const a = level === "capybara" || rng() < 0.7 ? int(rng, 11, 20) : int(rng, 3, 9) * 10;
      const answer = int(rng, 2, a - 2);
      return q(`${a} ${MINUS}`, answer, `= ${a - answer}`);
    }
    case "more": {
      const { n, m } = moreLess(level, rng, true);
      return { topic: "arithmetic", kind: "number", prompt: `What is ${n} more than ${m}?`, answer: m + n };
    }
    case "less": {
      const { n, m } = moreLess(level, rng, false);
      return { topic: "arithmetic", kind: "number", prompt: `What is ${n} less than ${m}?`, answer: m - n };
    }
  }
}

function addends(level: Level, rng: Rng): [number, number] {
  switch (level) {
    case "buffalo":
      return until(rng, (r) => [int(r, 1, 12), int(r, 1, 9)] as [number, number], ([a, b]) => a + b <= 20);
    case "capybara":
      // 16 + 7: a two-digit number and a one-digit number, often crossing the ten; or adding tens.
      return rng() < 0.7
        ? until(rng, (r) => [int(r, 11, 89), int(r, 3, 9)] as [number, number], ([a, b]) => crossesTen(a, b) && a + b < 100)
        : until(rng, (r) => [int(r, 11, 69), int(r, 1, 3) * 10] as [number, number], ([a, b]) => a + b < 100);
    case "baboon": {
      // Mostly two-digit answers: 43 + 51 (no carrying), 38 + 47 (carrying). Now and then
      // 48 + 65, carrying past a hundred, as a stretch.
      const roll = rng();
      if (roll < 0.3) return until(rng, (r) => [int(r, 15, 89), int(r, 15, 89)] as [number, number], ([a, b]) => crossesTen(a, b) && a + b > 100);
      if (roll < 0.65) return until(rng, (r) => [int(r, 11, 88), int(r, 11, 88)] as [number, number], ([a, b]) => !crossesTen(a, b) && a + b < 100);
      return until(rng, (r) => [int(r, 12, 79), int(r, 12, 79)] as [number, number], ([a, b]) => crossesTen(a, b) && a + b < 100);
    }
  }
}

function subtraction(level: Level, rng: Rng): [number, number] {
  switch (level) {
    case "buffalo":
      return until(rng, (r) => [int(r, 5, 20), int(r, 1, 9)] as [number, number], ([a, b]) => b < a);
    case "capybara":
      return rng() < 0.7
        ? until(rng, (r) => [int(r, 20, 99), int(r, 2, 9)] as [number, number], ([a, b]) => borrows(a, b))
        : until(rng, (r) => [int(r, 30, 99), int(r, 1, 5) * 10] as [number, number], ([a, b]) => b < a);
    case "baboon":
      // 56 − 23 (no exchange) and 72 − 37 (exchange).
      return rng() < 0.35
        ? until(rng, (r) => [int(r, 30, 99), int(r, 11, 89)] as [number, number], ([a, b]) => b < a && !borrows(a, b))
        : until(rng, (r) => [int(r, 30, 99), int(r, 11, 89)] as [number, number], ([a, b]) => b < a - 5 && borrows(a, b));
  }
}

function moreLess(level: Level, rng: Rng, more: boolean): { n: number; m: number } {
  switch (level) {
    case "buffalo":
      return { n: pick(rng, [1, 2, 10]), m: int(rng, 1, 18) };
    case "capybara": {
      const n = pick(rng, [1, 2, 5, 10]);
      return { n, m: more ? int(rng, 10, 99 - n) : int(rng, n + 10, 99) };
    }
    case "baboon": {
      // Across a ten, mostly: 6 more than 47, 5 less than 62. Sometimes across the hundred,
      // like "5 more than 97".
      const n = pick(rng, [3, 4, 5, 6, 7, 8, 9, 10, 20]);
      const hundred = rng() < 0.3;
      if (more) {
        return hundred
          ? { n, m: int(rng, 100 - n, 99) }
          : { n, m: until(rng, (r) => int(r, 12, 99 - n), (m) => n >= 10 || (m % 10) + n >= 10) };
      }
      return hundred
        ? { n, m: int(rng, 100, 99 + n) }
        : { n, m: until(rng, (r) => int(r, n + 11, 99), (m) => n >= 10 || m % 10 < n) };
    }
  }
}
