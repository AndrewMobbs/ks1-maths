import type { ChoiceQuestion, Level, Rng } from "../types.ts";
import { int, pick, shuffled, type Deal, randomDeal } from "../util.ts";

/**
 * Position and direction, from the Year 1 and 2 curriculum: quarter, half and three-quarter turns
 * clockwise and anticlockwise; left, right, above and below; and repeating patterns.
 */
export const ARROWS = ["↑", "→", "↓", "←"];

const TURNS: Record<Level, { name: string; by: number }[]> = {
  buffalo: [
    { name: "a quarter turn clockwise", by: 90 },
    { name: "a half turn", by: 180 },
  ],
  capybara: [
    { name: "a quarter turn clockwise", by: 90 },
    { name: "a quarter turn anticlockwise", by: -90 },
    { name: "a half turn", by: 180 },
  ],
  baboon: [
    { name: "a quarter turn clockwise", by: 90 },
    { name: "a quarter turn anticlockwise", by: -90 },
    { name: "a half turn", by: 180 },
    { name: "a three-quarter turn clockwise", by: 270 },
    { name: "a three-quarter turn anticlockwise", by: -270 },
  ],
};

const ANIMALS = [
  { icon: "🐱", name: "cat" },
  { icon: "🐶", name: "dog" },
  { icon: "🐰", name: "rabbit" },
  { icon: "🐸", name: "frog" },
  { icon: "🐷", name: "pig" },
  { icon: "🐮", name: "cow" },
  { icon: "🦊", name: "fox" },
  { icon: "🐻", name: "bear" },
  { icon: "🐵", name: "monkey" },
];

const SHAPES = ["🔴", "🔺", "🟦", "⭐", "🟢", "🔷"];

const UNITS: Record<Level, string[]> = {
  buffalo: ["AB", "ABC"],
  capybara: ["AB", "ABC", "AAB", "ABB"],
  baboon: ["ABC", "AAB", "ABB", "AABB", "ABCD", "ABAC"],
};

const choice = (prompt: string, answer: string, options: string[], extra: Partial<ChoiceQuestion> = {}): ChoiceQuestion => ({
  topic: "position",
  kind: "choice",
  prompt,
  options,
  answer,
  ...extra,
});

export function position(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): ChoiceQuestion {
  const form = deal("form", {
    buffalo: ["turn", "grid", "grid", "pattern"],
    capybara: ["turn", "turn", "grid", "pattern"],
    baboon: ["turn", "which-turn", "grid", "grid", "pattern"],
  }[level]);

  if (form === "turn") {
    const start = level === "buffalo" ? 0 : pick(rng, [0, 90, 180, 270]);
    const turn = pick(rng, TURNS[level]);
    const end = (((start + turn.by) % 360) + 360) % 360;
    return choice(`The arrow makes ${turn.name}. Which way does it point now?`, ARROWS[end / 90]!, ARROWS, { figure: { kind: "arrow", dir: start } });
  }

  if (form === "which-turn") {
    // From ↑ to ←: which turn was that? Only one option fits — a three-quarter turn clockwise is
    // not offered beside a quarter turn anticlockwise.
    const start = pick(rng, [0, 90, 180, 270]);
    const options = [
      { name: "a quarter turn clockwise", by: 90 },
      { name: "a quarter turn anticlockwise", by: -90 },
      { name: "a half turn", by: 180 },
    ];
    const t = pick(rng, options);
    const end = (((start + t.by) % 360) + 360) % 360;
    return choice(`The arrow turns to point ${ARROWS[end / 90]}. Which turn did it make?`, t.name, options.map((o) => o.name), { figure: { kind: "arrow", dir: start } });
  }

  if (form === "grid") {
    const cells = shuffled(rng, ANIMALS).slice(0, 9);
    const at = (r: number, c: number) => cells[r * 3 + c]!;
    const dirs = level === "baboon" ? ["left", "right", "above", "below", "two-right", "two-below"] : ["left", "right", "above", "below"];
    const dir = pick(rng, dirs);
    const [dr, dc] = { left: [0, -1], right: [0, 1], above: [-1, 0], below: [1, 0], "two-right": [0, 2], "two-below": [2, 0] }[dir] as [number, number];
    const ok = (n: number): boolean => n >= 0 && n < 3;
    let r: number;
    let c: number;
    do {
      r = int(rng, 0, 2);
      c = int(rng, 0, 2);
    } while (!ok(r + dr) || !ok(c + dc));
    const from = at(r, c);
    const target = at(r + dr, c + dc);
    const phrase = {
      left: "to the left of",
      right: "to the right of",
      above: "above",
      below: "below",
      "two-right": "two squares to the right of",
      "two-below": "two squares below",
    }[dir];
    // The wrong options include the animal on the other side — the left/right mix-up.
    const opposite = ok(r - dr) && ok(c - dc) ? at(r - dr, c - dc) : null;
    const others = shuffled(rng, cells.filter((x) => x !== target && x !== from && x !== opposite)).slice(0, opposite ? 2 : 3);
    const label = (a: { icon: string; name: string }): string => `${a.icon} ${a.name}`;
    return choice(
      `Which animal is ${phrase} the ${from.name} ${from.icon}?`,
      label(target),
      shuffled(rng, [target, ...(opposite ? [opposite] : []), ...others].map(label)),
      { figure: { kind: "grid", cols: 3, cells: cells.map((a) => a.icon) } },
    );
  }

  // A repeating pattern: what comes next?
  const unit = pick(rng, UNITS[level]);
  const letters = [...new Set(unit)];
  const shapes = shuffled(rng, SHAPES).slice(0, letters.length + 1);
  const shapeOf = (ch: string): string => shapes[letters.indexOf(ch)]!;
  const length = int(rng, Math.max(unit.length * 2, 6), Math.max(unit.length * 2, 6) + 2);
  const seq = Array.from({ length: length + 1 }, (_, i) => shapeOf(unit[i % unit.length]!));
  const answer = seq[length]!;
  return choice("What comes next in the pattern?", answer, shuffled(rng, shapes), { figure: { kind: "pattern", items: seq.slice(0, length) } });
}
