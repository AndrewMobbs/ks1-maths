import type { ChoiceQuestion, Instrument, Level, NumberQuestion, Rng } from "../types.ts";
import { int, pick, shuffled, type Deal, randomDeal } from "../util.ts";

/**
 * Measuring, from the Year 1 and 2 curriculum: read a ruler in centimetres, a measuring jug, a
 * thermometer and weighing scales; choose the right unit; compare two amounts.
 */
/** The things to measure, each with the longest it would really be, in cm. */
const THINGS: { thing: string; longest: number }[] = [
  { thing: "pencil", longest: 15 },
  { thing: "crayon", longest: 10 },
  { thing: "paintbrush", longest: 15 },
  { thing: "key", longest: 7 },
  { thing: "leaf", longest: 10 },
  { thing: "ribbon", longest: 15 },
];

/**
 * "Which unit would you use…?" Each question names the quantity — how long, how tall, how heavy,
 * how much, how hot — because a thing alone is ambiguous: the water in a bath has a depth (cm),
 * an amount (litres) and a temperature (°C). Only one kind of unit then fits; the options may
 * still offer the wrong size of that kind (ml for a bath), which is the point of the question.
 */
export type Quantity = "length" | "mass" | "capacity" | "temperature";
export const QUANTITY_WORDS: Record<Quantity, string[]> = {
  length: ["how long", "how tall"],
  mass: ["how heavy"],
  capacity: ["how much"],
  temperature: ["how hot", "how cold"],
};
export const UNIT_QUESTIONS: { what: string; quantity: Quantity; unit: string }[] = [
  { what: "how long a pencil is", quantity: "length", unit: "cm" },
  { what: "how tall a door is", quantity: "length", unit: "m" },
  { what: "how long a football pitch is", quantity: "length", unit: "m" },
  { what: "how heavy an apple is", quantity: "mass", unit: "g" },
  { what: "how heavy a big dog is", quantity: "mass", unit: "kg" },
  { what: "how much water a bath holds", quantity: "capacity", unit: "litres" },
  { what: "how much medicine fits on a spoon", quantity: "capacity", unit: "ml" },
  { what: "how hot it is outside", quantity: "temperature", unit: "°C" },
];
const UNITS = ["cm", "m", "g", "kg", "ml", "litres", "°C"];

/** Each instrument at each level: how far it goes, a tick every `step`, a number every `labelEvery`. */
const GAUGES: Record<Level, { instrument: Instrument; max: number; step: number; labelEvery: number; unit: string }[]> = {
  buffalo: [
    { instrument: "jug", max: 10, step: 1, labelEvery: 1, unit: "litres" },
    { instrument: "scales", max: 10, step: 1, labelEvery: 1, unit: "kg" },
    { instrument: "thermometer", max: 20, step: 1, labelEvery: 2, unit: "°C" },
  ],
  capybara: [
    { instrument: "jug", max: 10, step: 1, labelEvery: 2, unit: "litres" },
    { instrument: "jug", max: 500, step: 50, labelEvery: 100, unit: "ml" },
    { instrument: "scales", max: 20, step: 1, labelEvery: 5, unit: "kg" },
    { instrument: "thermometer", max: 30, step: 1, labelEvery: 5, unit: "°C" },
  ],
  baboon: [
    { instrument: "jug", max: 1000, step: 100, labelEvery: 200, unit: "ml" },
    { instrument: "jug", max: 500, step: 50, labelEvery: 100, unit: "ml" },
    { instrument: "scales", max: 1000, step: 50, labelEvery: 200, unit: "g" },
    { instrument: "scales", max: 20, step: 1, labelEvery: 5, unit: "kg" },
    { instrument: "thermometer", max: 40, step: 2, labelEvery: 10, unit: "°C" },
  ],
};

const WORD: Record<Instrument, string> = {
  jug: "How much water is in the jug?",
  scales: "How heavy is the parcel on the scales?",
  thermometer: "What temperature does the thermometer show?",
};

export function measuring(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): NumberQuestion | ChoiceQuestion {
  const form = deal("form", {
    buffalo: ["ruler", "ruler", "gauge", "gauge", "compare"],
    capybara: ["ruler", "gauge", "gauge", "unit", "compare"],
    baboon: ["ruler", "ruler", "gauge", "gauge", "gauge", "unit"],
  }[level]);

  if (form === "ruler") {
    // Baboon sometimes lays the thing from a number other than 0: read both ends.
    const length = level === "buffalo" ? 10 : 15;
    const offset = level === "baboon" && rng() < 0.45;
    const size = int(rng, 2, offset ? 9 : length - 1);
    const from = offset ? int(rng, 1, length - size - 1) : 0;
    const thing = pick(rng, THINGS.filter((t) => t.longest >= size)).thing;
    return {
      topic: "measures",
      kind: "number",
      prompt: `How long is the ${thing}?`,
      figure: { kind: "ruler", length, from, to: from + size, thing },
      answer: size,
      after: "cm",
    };
  }

  if (form === "gauge") {
    const g = deal("gauge", GAUGES[level]);
    // Buffalo reads numbered marks; higher levels read the unnumbered marks between them.
    const steps = g.max / g.step;
    let value = int(rng, 1, steps - 1) * g.step;
    if (level !== "buffalo" && value % g.labelEvery === 0 && rng() < 0.7) value = Math.min(g.max - g.step, value + g.step);
    return {
      topic: "measures",
      kind: "number",
      prompt: WORD[g.instrument],
      figure: { kind: "gauge", ...g, value },
      answer: value,
      after: g.unit,
    };
  }

  if (form === "unit") {
    const { what, unit } = deal("unit", UNIT_QUESTIONS);
    const options = shuffled(rng, [unit, ...shuffled(rng, UNITS.filter((u) => u !== unit)).slice(0, 3)]);
    return { topic: "measures", kind: "choice", prompt: `Which unit would you use to measure ${what}?`, options, answer: unit };
  }

  // Compare two amounts in the same unit.
  const [unit, noun, more] = pick(rng, [
    ["kg", "heavier", true],
    ["kg", "lighter", false],
    ["cm", "longer", true],
    ["cm", "shorter", false],
    ["litres", "more", true],
  ] as const);
  const a = int(rng, 2, level === "buffalo" ? 10 : 50);
  let b = int(rng, 2, level === "buffalo" ? 10 : 50);
  if (b === a) b = a + 1;
  const x = `${a} ${unit}`;
  const y = `${b} ${unit}`;
  const answer = (a > b) === more ? x : y;
  const prompt = noun === "more" ? `Which is more: ${x} or ${y}?` : `Which is ${noun}: ${x} or ${y}?`;
  return { topic: "measures", kind: "choice", prompt, options: [x, y], answer };
}
