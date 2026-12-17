import type { ChoiceQuestion, Level, NumberQuestion, PartShape, Rng, ShadeQuestion } from "../types.ts";
import { int, pick, shuffled, type Deal, randomDeal } from "../util.ts";

/**
 * Fractions, from the Year 1 and 2 curriculum: halves, quarters and
 * thirds of a shape and of an amount, three quarters, and that two quarters is a half.
 */

const GLYPH: Record<string, string> = { "1/2": "½", "1/3": "⅓", "2/3": "⅔", "1/4": "¼", "3/4": "¾" };
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const SUB = "₀₁₂₃₄₅₆₇₈₉";

/** A fraction the way it is printed: ½, ¾, or ²⁄₄ where there is no single character. */
export function frac(n: number, d: number): string {
  return GLYPH[`${n}/${d}`] ?? `${[...String(n)].map((c) => SUP[+c]).join("")}⁄${[...String(d)].map((c) => SUB[+c]).join("")}`;
}

/** The fractions each level knows, as [numerator, denominator]. */
const KNOWN: Record<Level, [number, number][]> = {
  buffalo: [[1, 2], [1, 4]],
  capybara: [[1, 2], [1, 4], [1, 3], [3, 4]],
  baboon: [[1, 2], [1, 4], [1, 3], [3, 4], [2, 3], [2, 4]],
};

const shapeFor = (rng: Rng, parts: number): PartShape => (parts === 4 ? pick(rng, ["bar", "circle", "grid"] as const) : pick(rng, ["bar", "circle"] as const));

export function fractions(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): NumberQuestion | ChoiceQuestion | ShadeQuestion {
  const form = deal("form", {
    buffalo: ["shade", "name", "of", "of"],
    capybara: ["shade", "name", "of", "of"],
    baboon: ["shade", "shade", "shade", "name", "name", "name", "of", "of", "of", "of", "same"],
  }[level]);
  const [n, d] = deal("fraction", KNOWN[level]);

  if (form === "shade") {
    // Baboon sometimes shades three quarters of a bar of eight: the same fraction, more parts.
    const scale = level === "baboon" && d === 4 && rng() < 0.35 ? 2 : 1;
    const parts = d * scale;
    return {
      topic: "fractions",
      kind: "shade",
      prompt: `Shade ${frac(n, d)} of the shape.`,
      shape: parts === 8 ? "bar" : shapeFor(rng, parts),
      parts,
      need: n * scale,
    };
  }

  if (form === "name") {
    // Name a shaded fraction from four. No two options are the same amount, so 2/4 and ½ never
    // stand side by side.
    const [sn, sd] = level === "baboon" ? ([n, d] as const) : n === 2 && d === 4 ? [1, 2] : [n, d];
    const parts = sd;
    const shaded = shuffled(rng, Array.from({ length: parts }, (_, i) => i)).slice(0, sn).sort((a, b) => a - b);
    const value = (x: [number, number]): number => x[0] / x[1];
    // Wrong options come from fractions the child has met: no thirds for a Buffalo.
    const pool: [number, number][] = level === "baboon" ? KNOWN.baboon : level === "capybara" ? KNOWN.capybara : [[1, 2], [1, 4], [3, 4]];
    const others = shuffled(rng, pool.filter((f) => value(f) !== sn / sd))
      .filter((f, i, all) => all.findIndex((g) => value(g) === value(f)) === i)
      .slice(0, 3);
    const answer = frac(sn, sd);
    return {
      topic: "fractions",
      kind: "choice",
      prompt: "What fraction of the shape is shaded?",
      figure: { kind: "parts", shape: shapeFor(rng, parts), parts, shaded },
      options: shuffled(rng, [answer, ...others.map(([a, b]) => frac(a, b))]),
      answer,
    };
  }

  if (form === "same") {
    // Equivalence, shown on a bar: ½ is ²⁄₄, ²⁄₄ is ½, and as a stretch ½ is ⁴⁄₈ and ¼ is ²⁄₈.
    const [[tn, td], [an, ad]] = pick(rng, [
      [[1, 2], [2, 4]],
      [[2, 4], [1, 2]],
      [[1, 2], [4, 8]],
      [[1, 4], [2, 8]],
    ] as [number, number][][]);
    const bar = Math.max(td, ad);
    const value = tn / td;
    const wrong = shuffled(rng, ([[1, 4], [3, 4], [1, 3], [2, 3], [1, 2]] as [number, number][]).filter(([x, y]) => x / y !== value)).slice(0, 3);
    return {
      topic: "fractions",
      kind: "choice",
      prompt: `Which fraction is the same as ${frac(tn, td)}?`,
      figure: { kind: "parts", shape: "bar", parts: bar, shaded: Array.from({ length: bar * value }, (_, i) => i) },
      options: shuffled(rng, [frac(an, ad), ...wrong.map(([x, y]) => frac(x, y))]),
      answer: frac(an, ad),
    };
  }

  // A fraction of an amount: ½ of 8, ¼ of 12, ¾ of 20.
  const [an, ad] = n === 2 && d === 4 ? [1, 2] : [n, d];
  const each = level === "buffalo" ? int(rng, 1, ad === 2 ? 5 : 3) : level === "capybara" ? int(rng, 2, ad === 2 ? 10 : 5) : int(rng, 2, ad === 2 ? 20 : 10);
  const whole = each * ad;
  const picture = level === "buffalo" || (level === "capybara" && whole <= 20 && rng() < 0.5);
  return {
    topic: "fractions",
    kind: "number",
    prompt: `What is ${frac(an, ad)} of ${whole}?`,
    figure: picture ? { kind: "array", rows: ad, cols: each } : undefined,
    before: `${frac(an, ad)} of ${whole} =`,
    answer: each * an,
  };
}
