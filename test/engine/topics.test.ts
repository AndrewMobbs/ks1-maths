import { describe, expect, it } from "vitest";
import { answerText, grade, responseText } from "../../src/engine/grade.ts";
import { EXAM_ROTATING, TOPICS, blurbFor, buildRound, sameness, topic } from "../../src/engine/paper.ts";
import { rngFromSeed } from "../../src/engine/rng.ts";
import { solve } from "../../src/engine/solve.ts";
import { fewestCoins } from "../../src/engine/topics/measures.ts";
import { QUANTITY_WORDS, UNIT_QUESTIONS } from "../../src/engine/topics/measures-curriculum.ts";
import { EXAM_LENGTH, LEVELS, TOPIC_ROUND_LENGTH, type Question } from "../../src/engine/types.ts";

const SEEDS = 400;

function numbersIn(q: Question): number[] {
  switch (q.kind) {
    case "number":
      return [q.answer];
    case "choice":
      return [];
    case "tally":
      return [q.need];
    case "shade":
      return [q.parts, q.need];
    case "boxes":
      return q.full;
    case "order":
    case "select":
      return q.items;
    case "coins":
      return [q.target];
    case "clock-read":
    case "clock-draw":
      return [q.h, q.m];
    case "graph-draw":
      return q.counts;
  }
}

describe.each(TOPICS.map((t) => [t.id, t] as const))("%s", (_id, topic) => {
  it.each(LEVELS)("at %s: every question is well formed and its own answer is right", (level) => {
    for (let seed = 0; seed < SEEDS; seed++) {
      const q = topic.make(level, rngFromSeed(seed));
      expect(q.topic).toBe(topic.id);
      expect(q.prompt.length).toBeGreaterThan(5);
      for (const n of numbersIn(q)) {
        expect(Number.isInteger(n), `${n} in ${JSON.stringify(q)}`).toBe(true);
        expect(n).toBeGreaterThanOrEqual(0);
      }
      const r = solve(q);
      expect(grade(q, r), JSON.stringify(q)).toBe(true);
      expect(answerText(q).length).toBeGreaterThan(0);
      expect(responseText(q, r).length).toBeGreaterThan(0);
    }
  });
});

describe("question rules", () => {
  const all = (id: string) =>
    LEVELS.flatMap((level) => Array.from({ length: SEEDS }, (_, s) => TOPICS.find((t) => t.id === id)!.make(level, rngFromSeed(s))));

  it("number bonds: exactly one pair makes the target", () => {
    for (const q of all("number-bonds")) {
      if (q.kind !== "select") throw new Error("kind");
      const target = Number(q.prompt.match(/make (\d+)/)![1]);
      let pairs = 0;
      for (let i = 0; i < q.items.length; i++)
        for (let j = i + 1; j < q.items.length; j++) if (q.items[i]! + q.items[j]! === target) pairs++;
      expect(pairs).toBe(1);
      expect(new Set(q.items).size).toBe(6);
    }
  });

  it("money: the fewest coins for the price is exactly the number asked for", () => {
    for (const q of all("money")) {
      if (q.kind !== "coins") throw new Error("kind");
      expect(fewestCoins(q.target).length).toBe(q.count);
      expect(grade(q, { kind: "coins", coins: [q.target] })).toBe(false);
    }
  });

  it("ordering: never already in order, and all different", () => {
    for (const q of all("ordering")) {
      if (q.kind !== "order") throw new Error("kind");
      expect(new Set(q.items).size).toBe(q.items.length);
      expect([...q.items].sort((a, b) => a - b)).not.toEqual(q.items);
    }
  });

  it("odd and even: there is something to circle and something to leave", () => {
    for (const q of all("odd-even")) {
      if (q.kind !== "select") throw new Error("kind");
      expect(q.answer.length).toBeGreaterThanOrEqual(2);
      expect(q.answer.length).toBeLessThanOrEqual(4);
    }
  });

  it.each(LEVELS)("odd and even: a %s round asks for both odd and even numbers", (level) => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const round = buildRound({ kind: "topic", topic: "odd-even" }, level, rngFromSeed(seed));
      const asked = new Set(round.map((q) => /each (odd|even) number/.exec(q.prompt)?.[1]));
      expect(asked, `seed ${seed}`).toEqual(new Set(["odd", "even"]));
    }
  });

  it("sequences: at least one blank, and the first two numbers are shown", () => {
    for (const q of all("sequences")) {
      if (q.kind !== "boxes") throw new Error("kind");
      expect(q.cells.filter((c) => c === null).length).toBeGreaterThan(0);
      expect(q.cells[0]).not.toBeNull();
      expect(q.cells[1]).not.toBeNull();
    }
  });

  it("subtraction never goes below zero", () => {
    for (const q of [...all("arithmetic"), ...all("word-problems")]) {
      if (q.kind !== "number") throw new Error("kind");
      expect(q.answer).toBeGreaterThanOrEqual(0);
    }
  });

  it("clock reading always offers the words of its own answer", () => {
    for (const q of all("clocks")) {
      if (q.kind !== "clock-read") continue;
      expect(q.relations).toContain(solve(q).kind === "clock-read" ? (solve(q) as { relation: string }).relation : "");
    }
  });

  it("a wrong number is marked wrong", () => {
    for (const q of all("arithmetic")) {
      if (q.kind !== "number") throw new Error("kind");
      expect(grade(q, { kind: "number", value: q.answer + 1 })).toBe(false);
    }
  });
});

describe("clock drawing", () => {
  const q = { topic: "clocks", kind: "clock-draw", prompt: "", h: 9, m: 15 } as const;
  it("accepts the hour hand on the 9 or just past it at quarter past 9", () => {
    expect(grade(q, { kind: "clock-draw", hourAngle: 270, minuteAngle: 90 })).toBe(true);
    expect(grade(q, { kind: "clock-draw", hourAngle: 285, minuteAngle: 90 })).toBe(true);
  });
  it("refuses the hands swapped, or the hour hand on the 10", () => {
    expect(grade(q, { kind: "clock-draw", hourAngle: 90, minuteAngle: 270 })).toBe(false);
    expect(grade(q, { kind: "clock-draw", hourAngle: 300, minuteAngle: 90 })).toBe(false);
  });
});

describe("rounds", () => {
  it.each(LEVELS)("a %s topic round is its level's length (8, 10, 12)", (level) => {
    for (const t of TOPICS) {
      const round = buildRound({ kind: "topic", topic: t.id }, level, rngFromSeed(3));
      expect(round).toHaveLength(TOPIC_ROUND_LENGTH[level]);
      expect(new Set(round.map((q) => JSON.stringify(q))).size).toBe(round.length);
      expect(round.every((q) => q.topic === t.id)).toBe(true);
    }
  });

  it.each(LEVELS)("a %s exam is twenty questions: every core topic, and two of shape, measures and data", (level) => {
    for (let seed = 0; seed < 50; seed++) {
      const round = buildRound({ kind: "exam" }, level, rngFromSeed(seed));
      expect(round).toHaveLength(EXAM_LENGTH);
      const topics = new Set(round.map((q) => q.topic));
      for (const t of TOPICS) if (!EXAM_ROTATING.includes(t.id)) expect(topics.has(t.id), t.id).toBe(true);
      expect(EXAM_ROTATING.filter((t) => topics.has(t))).toHaveLength(2);
      expect(new Set(round.map((q) => JSON.stringify(q))).size).toBe(EXAM_LENGTH);
    }
  });

  it.each(LEVELS)("a %s round never asks the same question twice, however its options are shuffled", (level) => {
    for (const mode of [{ kind: "exam" as const }, ...TOPICS.map((t) => ({ kind: "topic" as const, topic: t.id }))]) {
      for (let seed = 0; seed < 60; seed++) {
        const round = buildRound(mode, level, rngFromSeed(seed));
        const keys = round.map(sameness);
        const repeat = keys.find((k, i) => keys.indexOf(k) !== i);
        expect(repeat, `${level} ${mode.kind === "exam" ? "exam" : mode.topic} seed ${seed}`).toBeUndefined();
      }
    }
  });

  it("the same seed makes the same paper", () => {
    expect(buildRound({ kind: "exam" }, "baboon", rngFromSeed(9))).toEqual(buildRound({ kind: "exam" }, "baboon", rngFromSeed(9)));
  });
});

/**
 * Baboon calibration. At the end of Year 2 most sums are two-digit; a few (48 + 65, 5 more
 * than 97, 401 − 5) go past a hundred to stretch the ablest. A Baboon paper should have a
 * stretch question or two, not a paper of them.
 */
describe("Baboon is calibrated to end of Year 2", () => {
  const PAPERS = 300;
  const big = (q: Question): boolean => {
    if (q.kind !== "number") return false;
    const text = `${q.prompt} ${q.before ?? ""} ${q.after ?? ""}`;
    return q.answer >= 100 || (text.match(/\d+/g) ?? []).some((n) => Number(n) >= 100);
  };
  const sums = (q: Question): boolean => q.topic === "arithmetic" || q.topic === "word-problems";

  it("most sums and stories stay under a hundred", () => {
    let total = 0;
    let stretch = 0;
    for (let seed = 0; seed < PAPERS; seed++) {
      for (const q of buildRound({ kind: "exam" }, "baboon", rngFromSeed(seed)).filter(sums)) {
        total++;
        if (big(q)) stretch++;
      }
    }
    const share = stretch / total;
    const perPaper = stretch / PAPERS;
    // Fewer than 3 in 10 sums and stories reach past 100, but some do, so the stretch is there.
    // (About one in two papers has one, since the paper also covers shape, measures and data;
    // what matters is the share among the sums.)
    expect(share).toBeLessThan(0.3);
    expect(share).toBeGreaterThan(0.07);
    expect(perPaper).toBeGreaterThan(0.4);
    expect(perPaper).toBeLessThan(2);
  });

  it("sequences and money stay within a hundred", () => {
    for (let seed = 0; seed < PAPERS; seed++) {
      for (const q of buildRound({ kind: "exam" }, "baboon", rngFromSeed(seed))) {
        if (q.kind === "boxes") expect(Math.max(...q.full)).toBeLessThanOrEqual(100);
        if (q.kind === "coins") expect(q.target).toBeLessThan(100);
      }
    }
  });
});

/**
 * The three animals stay in order. For every topic whose difficulty is the size of its numbers,
 * the typical largest number climbs from Buffalo to Capybara and does not fall from Capybara to
 * Baboon. (Clocks, graphs and cubes get harder by what they ask, not by number size.)
 */
describe("levels stay in order", () => {
  // Place value and fractions, like clocks, get harder by what they ask rather than by size.
  const SIZED = ["ordering", "sequences", "arithmetic", "word-problems", "times-tables", "number-words", "odd-even", "number-bonds", "money", "shapes"];
  const median = (id: string, level: (typeof LEVELS)[number]): number => {
    const t = TOPICS.find((x) => x.id === id)!;
    const maxes = Array.from({ length: 600 }, (_, s) => Math.max(...(JSON.stringify(t.make(level, rngFromSeed(s))).match(/\d+/g) ?? []).map(Number)));
    return maxes.sort((a, b) => a - b)[300]!;
  };
  it.each(SIZED)("%s: buffalo < capybara <= baboon", (id) => {
    const [b, c, a] = LEVELS.map((l) => median(id, l));
    expect(b).toBeLessThan(c!);
    expect(c).toBeLessThanOrEqual(a!);
  });
});

describe("the new curriculum topics", () => {
  const all = (id: string, level: (typeof LEVELS)[number]) =>
    Array.from({ length: SEEDS }, (_, s) => TOPICS.find((t) => t.id === id)!.make(level, rngFromSeed(s)));

  it("fraction options are all different amounts, and include the answer", () => {
    const value = (f: string): number => {
      const glyph: Record<string, number> = { "½": 1 / 2, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 1 / 4, "¾": 3 / 4, "²⁄₄": 2 / 4, "⁴⁄₈": 4 / 8, "²⁄₈": 2 / 8 };
      return glyph[f]!;
    };
    for (const level of LEVELS)
      for (const q of all("fractions", level)) {
        if (q.kind !== "choice") continue;
        expect(q.options).toContain(q.answer);
        const values = q.options.map(value);
        expect(values.every((v) => v !== undefined)).toBe(true);
        expect(new Set(values).size).toBe(q.options.length);
      }
  });

  it("Buffalo fractions ask about halves and quarters only, and offer no thirds", () => {
    for (const q of all("fractions", "buffalo")) {
      expect(JSON.stringify(q)).not.toMatch(/⅓|⅔|²⁄/);
      if (q.kind === "choice") expect(q.answer).toMatch(/½|¼/);
      expect(q.prompt).not.toMatch(/¾/);
    }
  });

  it("shading asks for fewer parts than the shape has", () => {
    for (const level of LEVELS)
      for (const q of all("fractions", level)) if (q.kind === "shade") expect(q.need).toBeLessThan(q.parts);
  });

  it("comparisons give every answer: <, > and =", () => {
    for (const level of LEVELS) {
      const answers = new Set(all("place-value", level).flatMap((q) => (q.kind === "choice" ? [q.answer] : [])));
      expect([...answers].sort()).toEqual(["<", "=", ">"]);
    }
  });

  it("the number line arrow sits inside the line, between the labels", () => {
    for (const level of LEVELS)
      for (const q of all("place-value", level)) {
        if (q.figure?.kind !== "numberline") continue;
        const f = q.figure;
        expect(f.at).toBeGreaterThan(f.from);
        expect(f.at).toBeLessThan(f.to);
        expect(f.labels).not.toContain(f.at);
      }
  });

  it("times tables: Buffalo and Capybara stay in the 2, 5 and 10 times tables", () => {
    for (const level of ["buffalo", "capybara"] as const)
      for (const q of all("times-tables", level)) {
        if (q.kind !== "number") continue;
        const sum = `${q.before ?? ""} ${q.after ?? ""}`;
        const times = sum.match(/(\d+) × (\d+)/);
        const divide = sum.match(/\d+ ÷ (\d+)/);
        if (times) expect([Number(times[1]), Number(times[2])].some((n) => [2, 5, 10].includes(n))).toBe(true);
        if (divide) expect([2, 5, 10]).toContain(Number(divide[1]));
      }
  });
});

describe("measuring", () => {
  it("things on the ruler are a believable length, and the ends sit on the ruler", () => {
    const longest: Record<string, number> = { key: 7, leaf: 10, crayon: 10 };
    for (const level of LEVELS)
      for (let seed = 0; seed < 400; seed++) {
        const q = topic("measures").make(level, rngFromSeed(seed));
        if (q.figure?.kind !== "ruler") continue;
        const { from, to, length, thing } = q.figure;
        expect(to - from).toBeLessThanOrEqual(longest[thing] ?? 15);
        expect(from).toBeGreaterThanOrEqual(0);
        expect(to).toBeLessThanOrEqual(length);
      }
  });
});

describe("choosing a unit", () => {
  it("every question names the quantity, so only one kind of unit can be right", () => {
    for (const q of UNIT_QUESTIONS) {
      expect(QUANTITY_WORDS[q.quantity].some((w) => q.what.startsWith(w)), q.what).toBe(true);
    }
  });

  it("the bath asks how much water it holds, not about the water in it", () => {
    const seen = new Set<string>();
    for (const level of LEVELS)
      for (let seed = 0; seed < 400; seed++) {
        const q = topic("measures").make(level, rngFromSeed(seed));
        if (q.kind === "choice" && q.prompt.startsWith("Which unit")) seen.add(q.prompt);
      }
    expect(seen).toContain("Which unit would you use to measure how much water a bath holds?");
    expect([...seen].some((p) => p.includes("the water in a bath"))).toBe(false);
  });
});

describe("splash blurbs", () => {
  it.each(LEVELS)("the %s number bonds tile names exactly the totals it asks for", (level) => {
    const totals = new Set<number>();
    for (let seed = 0; seed < 400; seed++) {
      const q = topic("number-bonds").make(level, rngFromSeed(seed));
      totals.add(Number(/make (\d+)/.exec(q.prompt)![1]));
    }
    const named = new Set((blurbFor(topic("number-bonds"), level).match(/\d+/g) ?? []).map(Number));
    expect(named).toEqual(totals);
  });

  it("Buffalo's tiles promise nothing Buffalo does not get", () => {
    expect(blurbFor(topic("fractions"), "buffalo")).not.toMatch(/third/);
    expect(blurbFor(topic("times-tables"), "buffalo")).not.toMatch(/5/);
    expect(blurbFor(topic("number-words"), "buffalo")).not.toMatch(/hundred/);
  });
});

describe("a round mixes its kinds of question", () => {
  const SEEDS = 60;
  // In a round, each choice (the kind of question, the times table, the fraction…) is dealt from a
  // shuffled deck: an option listed m times out of n comes up m × (draws ÷ n) times, give or take
  // one deck. Picking at random each time could leave one out of a whole round.
  it.each(TOPICS.flatMap((t) => LEVELS.map((l) => [t.id, l] as const)))("%s for %s", (id, level) => {
    for (let seed = 0; seed < SEEDS; seed++) {
      const draws = new Map<string, { options: readonly unknown[]; values: string[] }>();
      buildRound({ kind: "topic", topic: id }, level, rngFromSeed(seed), (_t, key, value, options) => {
        const k = `${key} ${JSON.stringify(options)}`;
        const d = draws.get(k) ?? { options, values: [] };
        d.values.push(JSON.stringify(value));
        draws.set(k, d);
      });
      for (const [k, { options, values }] of draws) {
        const n = options.length;
        for (const v of new Set(options.map((o) => JSON.stringify(o)))) {
          const m = options.filter((o) => JSON.stringify(o) === v).length;
          const got = values.filter((x) => x === v).length;
          const lo = m * Math.floor(values.length / n) - m;
          const hi = m * Math.ceil(values.length / n) + m;
          expect(got, `seed ${seed}, ${k}: ${v} came up ${got} times in ${values.length}`).toBeGreaterThanOrEqual(lo);
          expect(got, `seed ${seed}, ${k}: ${v} came up ${got} times in ${values.length}`).toBeLessThanOrEqual(hi);
        }
      }
    }
  });

  it("every Baboon measuring round asks which unit to use", () => {
    for (let seed = 0; seed < 300; seed++) {
      const round = buildRound({ kind: "topic", topic: "measures" }, "baboon", rngFromSeed(seed));
      expect(round.filter((q) => q.prompt.startsWith("Which unit")).length, `seed ${seed}`).toBeGreaterThanOrEqual(2);
      expect(round.filter((q) => q.figure?.kind === "ruler").length, `seed ${seed}`).toBeLessThanOrEqual(4);
    }
  });
});

describe("story pictures", () => {
  // Pictures of money, or of more than one thing, would give part of the sum away.
  const GIVEAWAYS = ["🪙", "💰", "💷", "💵", "💶", "🧦", "🛍️", "🍒", "📚", "👭", "👬", "👫"];

  it.each(LEVELS.flatMap((l) => (["money", "word-problems"] as const).map((t) => [t, l] as const)))("%s for %s: one of each thing, no coins, no new numbers", (id, level) => {
    for (let seed = 0; seed < 400; seed++) {
      const q = topic(id).make(level, rngFromSeed(seed));
      expect(q.scene, q.prompt).toBeDefined();
      const icons = q.scene!.items.map((i) => i.icon);
      expect(icons.length).toBeGreaterThan(0);
      expect(icons.length).toBeLessThanOrEqual(3);
      for (const g of GIVEAWAYS) expect(icons, q.prompt).not.toContain(g);
      // A girl and a boy may both appear; nothing else twice.
      const things = icons.filter((i) => !["👧", "👦"].includes(i));
      expect(new Set(things).size, q.prompt).toBe(things.length);
      // A price tag only ever repeats a price from the question.
      for (const item of q.scene!.items) if (item.tag) expect(q.prompt, item.tag).toContain(item.tag);
    }
  });

  it("the change story shows the price, not the coin paid with", () => {
    for (let seed = 0; seed < 400; seed++) {
      const q = topic("word-problems").make("baboon", rngFromSeed(seed));
      if (!q.prompt.includes("change")) continue;
      const coin = /pays with a (\S+) coin/.exec(q.prompt)![1]!;
      expect(q.scene!.items.map((i) => i.tag ?? "")).not.toContain(coin);
    }
  });
});
