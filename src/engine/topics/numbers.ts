import type { BoxesQuestion, Level, NumberQuestion, OrderQuestion, Rng, SelectQuestion } from "../types.ts";
import { capitalise, distinct, int, numberToWords, pick, shuffled, until, type Deal, randomDeal } from "../util.ts";

/**
 * Ordering: "Write the following numbers in order", smallest to largest.
 */
export function ordering(level: Level, rng: Rng): OrderQuestion {
  const items = until(
    rng,
    (r) => {
      switch (level) {
        case "buffalo":
          return distinct(r, 4, (q) => int(q, 1, 20));
        case "capybara":
          // Every number in its own ten: compare the tens digit and you are done.
          return distinct(r, 5, (q) => int(q, 10, 99), (xs, x) => !xs.some((y) => Math.floor(y / 10) === Math.floor(x / 10)));
        case "baboon":
          // Six numbers; some days two share a tens digit, so the ones have to be read too.
          return r() < 0.5
            ? distinct(r, 6, (q) => int(q, 10, 99), (xs, x) => !xs.some((y) => Math.floor(y / 10) === Math.floor(x / 10)))
            : distinct(r, 6, (q) => int(q, 10, 99));
      }
    },
    (xs) => xs.some((x, i) => i > 0 && x < xs[i - 1]!), // never already in order
  );
  return { topic: "ordering", kind: "order", prompt: "Write these numbers in order, smallest first.", items };
}

/**
 * Sequences: fill the missing numbers in a row, or say what comes next in a
 * pattern whose steps grow (1, 2, 4, 7, …).
 */
export function sequences(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): BoxesQuestion {
  // Baboon: a third "what comes next" with growing steps; Capybara: a quarter, with steady steps.
  if (level === "baboon" && deal("kind", ["next", "fill", "fill"]) === "next") return nextTwo(rng, true);
  if (level === "capybara" && deal("kind", ["next", "fill", "fill", "fill"]) === "next") return nextTwo(rng, false);

  const { steps, length, blanks, max } = {
    buffalo: { steps: [1, 2, 10], length: 5, blanks: 1, max: 50 },
    // Counting in 2s, 5s and 10s (and the odd 3s) below 60; Baboon adds 4s and goes to 100.
    capybara: { steps: [2, 2, 5, 5, 10, 10, 3], length: 6, blanks: 2, max: 60 },
    baboon: { steps: [2, 3, 4, 5, 10], length: 6, blanks: 2, max: 100 },
  }[level];
  const step = pick(rng, steps);
  const down = level !== "buffalo" && rng() < (level === "capybara" ? 0.2 : 0.35);
  const span = step * (length - 1);
  const first = int(rng, 0, max - span);
  let full = Array.from({ length }, (_, i) => first + i * step);
  if (down) full = full.reverse();
  // The first two always show, so the step can be seen. Blanks sit anywhere after them.
  const where = shuffled(rng, Array.from({ length: length - 2 }, (_, i) => i + 2)).slice(0, blanks);
  const cells = full.map((v, i) => (where.includes(i) ? null : v));
  return { topic: "sequences", kind: "boxes", prompt: "Write the missing numbers in the boxes.", cells, full };
}

function nextTwo(rng: Rng, hard: boolean): BoxesQuestion {
  let full: number[];
  const pattern = hard ? pick(rng, ["growing", "growing", "doubling", "steady"] as const) : "steady";
  if (pattern === "growing") {
    // 1, 2, 4, 7, 11, 16: the gap grows by one each time.
    const start = int(rng, 1, 10);
    const gap = int(rng, 1, 2);
    full = [start];
    for (let i = 0; i < 5; i++) full.push(full[i]! + gap + i);
  } else if (pattern === "doubling") {
    const start = pick(rng, [1, 2, 3]);
    full = Array.from({ length: 6 }, (_, i) => start * 2 ** i);
  } else {
    const step = pick(rng, hard ? [3, 4, 5, 6, 11] : [2, 5, 10]);
    const start = int(rng, 1, hard ? 40 : 30);
    full = Array.from({ length: 6 }, (_, i) => start + i * step);
    if (rng() < 0.3) full = full.reverse();
  }
  const cells = full.map((v, i) => (i >= 4 ? null : v));
  return { topic: "sequences", kind: "boxes", prompt: "What are the next two numbers?", cells, full };
}

/** Numbers in words: "Write these words in numbers". */
export function numberWords(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): NumberQuestion {
  let n: number;
  switch (level) {
    case "buffalo":
      n = rng() < 0.8 ? int(rng, 1, 20) : pick(rng, [30, 40, 50]);
      break;
    case "capybara":
      n = rng() < 0.85 ? int(rng, 21, 99) : pick(rng, [100, 200, 300, 500]);
      break;
    case "baboon": {
      // The tricky ones: a zero in the tens (706), a zero in the ones (150), and the rest.
      const h = int(rng, 1, 9) * 100;
      // A mix of two-digit numbers (sixty-eight) and hundreds with a zero in them.
      const form = deal("form", ["zero-tens", "zero-ones", "full", "two-digit", "two-digit"] as const);
      n =
        form === "zero-tens" ? h + int(rng, 1, 9)
        : form === "zero-ones" ? h + int(rng, 1, 9) * 10
        : form === "full" ? h + int(rng, 11, 99)
        : int(rng, 21, 99);
      break;
    }
  }
  return {
    topic: "number-words",
    kind: "number",
    prompt: "Write this number in figures.",
    before: `${capitalise(numberToWords(n))}:`,
    answer: n,
  };
}

/** Odd and even: "Draw a circle around each even number." */
export function oddEven(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): SelectQuestion {
  const max = { buffalo: 20, capybara: 50, baboon: 100 }[level];
  const want = level === "buffalo" ? "even" : deal("want", ["even", "even", "even", "odd", "odd"] as const);
  const items = until(
    rng,
    (r) => distinct(r, 6, (q) => int(q, 1, max)),
    (xs) => {
      const evens = xs.filter((x) => x % 2 === 0).length;
      return evens >= 2 && evens <= 4;
    },
  );
  const answer = items.flatMap((x, i) => ((x % 2 === 0) === (want === "even") ? [i] : []));
  return {
    topic: "odd-even",
    kind: "select",
    prompt: `Look at these numbers. Circle each ${want} number.`,
    items,
    answer,
  };
}

/** Number bonds: "Which two numbers make 1000?" — exactly one pair does. */
export function numberBonds(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): SelectQuestion {
  const { target, unit } = deal("target", {
    buffalo: [{ target: 10, unit: 1 }],
    capybara: [{ target: 20, unit: 1 }, { target: 100, unit: 10 }],
    baboon: [{ target: 100, unit: 5 }, { target: 1000, unit: 50 }, { target: 1000, unit: 100 }],
  }[level]);
  const candidate = (r: Rng): number => int(r, 1, target / unit - 1) * unit;
  const a = until(rng, candidate, (x) => x * 2 !== target);
  const pool = [a, target - a];
  // Four more, none of which completes a pair with anything already there. Half the target
  // is a fine trap — there is only one of it.
  const more = distinct(rng, 4, candidate, (xs, x) => ![...pool, ...xs].some((y) => y + x === target || y === x));
  const items = shuffled(rng, [...pool, ...more]);
  return {
    topic: "number-bonds",
    kind: "select",
    prompt: `Which two numbers make ${target}? Circle them.`,
    items,
    answer: [items.indexOf(a), items.indexOf(target - a)].sort((x, y) => x - y),
    exactly: 2,
  };
}
