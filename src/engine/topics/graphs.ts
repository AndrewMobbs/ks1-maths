import type { GraphDrawQuestion, Level, NumberQuestion, Rng } from "../types.ts";
import { int, pick, shuffled, until, type Deal, randomDeal } from "../util.ts";

/**
 * Block graphs: read a block graph of animals, and draw one.
 */
export const SETS: { name: string; icon: string }[][] = [
  [
    { name: "Spiders", icon: "🕷️" },
    { name: "Ants", icon: "🐜" },
    { name: "Ladybirds", icon: "🐞" },
    { name: "Snails", icon: "🐌" },
    { name: "Bees", icon: "🐝" },
  ],
  [
    { name: "Apples", icon: "🍎" },
    { name: "Bananas", icon: "🍌" },
    { name: "Pears", icon: "🍐" },
    { name: "Grapes", icon: "🍇" },
    { name: "Cherries", icon: "🍒" },
  ],
  [
    { name: "Cats", icon: "🐱" },
    { name: "Dogs", icon: "🐶" },
    { name: "Fish", icon: "🐟" },
    { name: "Rabbits", icon: "🐰" },
    { name: "Birds", icon: "🐦" },
  ],
  [
    { name: "Cars", icon: "🚗" },
    { name: "Buses", icon: "🚌" },
    { name: "Bikes", icon: "🚲" },
    { name: "Vans", icon: "🚐" },
    { name: "Lorries", icon: "🚚" },
  ],
];

const lower = (s: string): string => s.toLowerCase();

export function graphs(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): NumberQuestion | GraphDrawQuestion {
  const set = pick(rng, SETS);
  const categories = set.map((c) => c.name);
  const icons = set.map((c) => c.icon);
  const max = level === "buffalo" ? 5 : 6;

  // About a third of the time, draw the graph; otherwise read one.
  if (deal("kind", ["draw", "read", "read"]) === "draw") {
    const counts = until(rng, (r) => set.map(() => int(r, 0, 5)), (cs) => cs.some((c) => c > 0));
    return {
      topic: "graphs",
      kind: "graph-draw",
      prompt: "Count the pictures. Colour the blocks to show how many of each.",
      categories,
      icons,
      counts,
      max: 5,
    };
  }

  const counts = until(
    rng,
    (r) => set.map(() => int(r, level === "buffalo" ? 1 : 0, max)),
    (cs) => new Set(cs).size >= 3,
  );
  const figure = { kind: "graph" as const, categories, icons, counts, max };
  const forms = {
    buffalo: ["count", "count", "most"],
    capybara: ["count", "more", "more", "most"],
    baboon: ["count", "more", "more", "fewer", "total"],
  }[level];
  const form = pick(rng, forms);
  const [i, j] = until(
    rng,
    (r) => shuffled(r, [0, 1, 2, 3, 4]).slice(0, 2) as [number, number],
    ([a, b]) => counts[a]! > counts[b]!,
  );
  const a = categories[i]!;
  const b = categories[j]!;
  const ask = (prompt: string, answer: number): NumberQuestion => ({ topic: "graphs", kind: "number", prompt, figure, answer });

  switch (form) {
    case "count":
      return ask(`How many ${lower(a)} are there?`, counts[i]!);
    case "more":
      return ask(`How many more ${lower(a)} than ${lower(b)} are there?`, counts[i]! - counts[j]!);
    case "fewer":
      return ask(`How many fewer ${lower(b)} than ${lower(a)} are there?`, counts[i]! - counts[j]!);
    case "total":
      return ask(`How many ${lower(a)} and ${lower(b)} are there altogether?`, counts[i]! + counts[j]!);
    default: {
      // "most": only when one column is the tallest on its own, and the answer is its count.
      const top = Math.max(...counts);
      if (counts.filter((c) => c === top).length > 1) return ask(`How many ${lower(a)} are there?`, counts[i]!);
      return ask("Find the tallest column. How many are in it?", top);
    }
  }
}
