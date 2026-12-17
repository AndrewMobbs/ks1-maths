import type { ChoiceQuestion, Level, NumberQuestion, Rng } from "../types.ts";
import { int, pick, type Deal, randomDeal } from "../util.ts";

/**
 * Place value, from the Year 1 and 2 curriculum: tens and
 * ones, partitioning, comparing with <, > and =, and reading a number line.
 */
type Form = "worth" | "tens" | "partition" | "compare" | "line";

const FORMS: Record<Level, Form[]> = {
  buffalo: ["tens", "partition", "compare", "compare", "line", "line"],
  capybara: ["worth", "tens", "partition", "compare", "compare", "line"],
  baboon: ["worth", "partition", "partition", "compare", "compare", "line"],
};

export const SYMBOLS = ["<", ">", "="];

const number = (prompt: string, answer: number, extra: Partial<NumberQuestion> = {}): NumberQuestion => ({
  topic: "place-value",
  kind: "number",
  prompt,
  answer,
  ...extra,
});

/** A two-digit number with no zero in it, so both digits mean something. */
const twoDigit = (rng: Rng, lo = 11, hi = 99): number => {
  for (;;) {
    const n = int(rng, lo, hi);
    if (n % 10 !== 0) return n;
  }
};

const symbol = (a: number, b: number): string => (a < b ? "<" : a > b ? ">" : "=");

export function placeValue(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): NumberQuestion | ChoiceQuestion {
  const max = level === "buffalo" ? 50 : 99;
  switch (deal("form", FORMS[level])) {
    case "worth": {
      // What is the 4 in 47 worth? Baboon now and then asks about a hundreds number.
      if (level === "baboon" && rng() < 0.25) {
        const n = int(rng, 1, 9) * 100 + twoDigit(rng);
        const place = pick(rng, [100, 10] as const);
        const digit = Math.floor(n / place) % 10;
        return number(`What is the ${digit} in ${n} worth?`, digit * place);
      }
      const n = twoDigit(rng, 21, max);
      const tens = Math.floor(n / 10);
      return rng() < 0.6 || tens === n % 10 ? number(`What is the ${tens} in ${n} worth?`, tens * 10) : number(`What is the ${n % 10} in ${n} worth?`, n % 10);
    }
    case "tens": {
      const n = twoDigit(rng, 11, max);
      return rng() < 0.6 ? number(`How many tens are there in ${n}?`, Math.floor(n / 10)) : number(`How many ones are there in ${n}?`, n % 10);
    }
    case "partition": {
      const n = twoDigit(rng, 11, max);
      const tens = Math.floor(n / 10) * 10;
      const ones = n % 10;
      if (level === "baboon" && rng() < 0.4 && tens >= 20) {
        // Not the usual split: 47 = 30 + [17].
        const t = tens - 10;
        return number("Write the missing number.", n - t, { before: `${n} = ${t} +` });
      }
      return rng() < 0.5
        ? number("Write the missing number.", tens, { before: `${n} =`, after: `+ ${ones}` })
        : number("Write the missing number.", ones, { before: `${n} = ${tens} +` });
    }
    case "compare": {
      let left: string;
      let right: string;
      let a: number;
      let b: number;
      if (level === "baboon" && rng() < 0.5) {
        // One side a sum or tens-and-ones: 40 + 5 ? 54.
        a = twoDigit(rng, 21, 89);
        const style = rng() < 0.5;
        left = style ? `${Math.floor(a / 10) * 10} + ${a % 10}` : `${Math.floor(a / 10)} tens and ${a % 10} ones`;
        b = pick(rng, [a, a, Number(String(a).split("").reverse().join("")), a + pick(rng, [-10, -1, 1, 10])]);
        right = String(b);
      } else {
        a = level === "buffalo" ? int(rng, 1, 20) : twoDigit(rng);
        // The trap the curriculum cares about: 36 and 63, the same digits the other way round.
        b = level !== "buffalo" && rng() < 0.4 && a % 11 !== 0 ? Number(String(a).split("").reverse().join("")) : rng() < 0.2 ? a : level === "buffalo" ? int(rng, 1, 20) : twoDigit(rng);
        left = String(a);
        right = String(b);
      }
      return {
        topic: "place-value",
        kind: "choice",
        prompt: "Choose <, > or = to make this true.",
        before: left,
        after: right,
        options: SYMBOLS,
        answer: symbol(a, b),
      };
    }
    case "line": {
      // Read the number line. Buffalo counts in ones to 10 or 20; Capybara in tens to 100;
      // Baboon finds a number half-way between the tens.
      if (level === "buffalo") {
        const to = pick(rng, [10, 20]);
        let at = int(rng, 1, to - 1);
        if (at % 5 === 0) at += 1;
        return number("What number is the arrow pointing to?", at, {
          figure: { kind: "numberline", from: 0, to, step: 1, labels: to === 10 ? [0, 5, 10] : [0, 10, 20], at },
        });
      }
      if (level === "capybara") {
        let at = int(rng, 1, 9) * 10;
        if (at === 50) at = 60;
        return number("What number is the arrow pointing to?", at, {
          figure: { kind: "numberline", from: 0, to: 100, step: 10, labels: [0, 50, 100], at },
        });
      }
      const at = int(rng, 1, 19) * 5;
      return number("What number is the arrow pointing to?", at === 50 ? 55 : at, {
        figure: { kind: "numberline", from: 0, to: 100, step: 10, labels: [0, 100], at: at === 50 ? 55 : at },
      });
    }
  }
}
