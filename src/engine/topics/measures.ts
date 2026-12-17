import type {
  ClockDrawQuestion,
  ClockReadQuestion,
  CoinsQuestion,
  Level,
  NumberQuestion,
  Relation,
  Rng,
} from "../types.ts";
import { int, money, pick, until, type Deal, randomDeal } from "../util.ts";
import { SHOP } from "./things.ts";

/** UK coins, in pence. */
export const COINS = [1, 2, 5, 10, 20, 50, 100, 200] as const;

/** The fewest coins that make `pence`. Greedy is optimal for UK coins. */
export function fewestCoins(pence: number): number[] {
  const out: number[] = [];
  let left = pence;
  for (const c of [...COINS].reverse()) {
    while (left >= c) {
      out.push(c);
      left -= c;
    }
  }
  return out;
}

const COUNT_WORD = ["", "one", "two", "three", "four", "five"];

/**
 * Paying with coins: "If a pencil costs 26p, which three coins would you use to pay for it
 * exactly?" The price is always one whose fewest-coin answer uses exactly that many coins,
 * so the question has an answer and "three" is not a hint that can be met with smaller
 * change.
 */
export function moneyQuestion(level: Level, rng: Rng): CoinsQuestion {
  const { counts, coins, max } = {
    buffalo: { counts: [2], coins: [1, 2, 5, 10], max: 20 },
    capybara: { counts: [2, 2, 3], coins: [1, 2, 5, 10, 20], max: 50 },
    baboon: { counts: [3, 3, 3, 4], coins: [1, 2, 5, 10, 20, 50], max: 99 },
  }[level];
  const count = pick(rng, counts);
  const target = until(
    rng,
    (r) => Array.from({ length: count }, () => pick(r, coins)).reduce((a, b) => a + b, 0),
    (t) => t <= max && fewestCoins(t).length === count,
  );
  const { name, icon } = pick(rng, SHOP);
  return {
    topic: "money",
    kind: "coins",
    prompt: `${name.charAt(0).toUpperCase()}${name.slice(1)} costs ${money(target)}. Which ${COUNT_WORD[count]} coins would you use to pay for it exactly?`,
    // The thing and its price tag; the coins are the answer, so none are drawn.
    scene: { items: [{ icon, tag: money(target) }] },
    target,
    count,
    example: fewestCoins(target),
  };
}

/**
 * Counting cubes: "This box shape, or cuboid, is built with small bricks. How many of the
 * small bricks are needed?" Width × depth × height, drawn in an oblique view.
 */
export function shapes(level: Level, rng: Rng): NumberQuestion {
  const [w, d, h] = until(
    rng,
    (r): [number, number, number] =>
      // Buffalo: one flat layer, every cube in sight. Capybara: up to three high or two deep.
      // Baboon: up to three each way, such as 2 × 2 × 2.
      level === "buffalo"
        ? [int(r, 1, 5), int(r, 1, 3), 1]
        : level === "capybara"
          ? [int(r, 1, 4), int(r, 1, 2), int(r, 1, 3)]
          : [int(r, 1, 3), int(r, 1, 3), int(r, 1, 3)],
    ([x, y, z]) => {
      const v = x * y * z;
      return level === "buffalo" ? v >= 2 && v <= 10 : level === "capybara" ? v >= 4 && v <= 12 && z * y > 1 : v >= 6 && v <= 18;
    },
  );
  return {
    topic: "shapes",
    kind: "number",
    prompt: "This cuboid is built from small cubes. How many cubes are needed to build it?",
    figure: { kind: "cuboid", w, d, h },
    answer: w * d * h,
    after: "cubes",
  };
}

const RELATIONS_BY_LEVEL: Record<Level, Relation[]> = {
  buffalo: ["o'clock", "half past"],
  capybara: ["o'clock", "half past", "quarter past"],
  baboon: ["o'clock", "half past", "quarter past", "quarter to"],
};

const MINUTE: Record<Relation, number> = { "o'clock": 0, "quarter past": 15, "half past": 30, "quarter to": 45 };

/** The time in words: the hour named is the one after for "quarter to". */
export function spoken(h: number, m: number): { relation: Relation; hour: number } {
  const relation = (Object.keys(MINUTE) as Relation[]).find((r) => MINUTE[r] === m);
  if (!relation) throw new Error(`no words for :${m}`);
  return { relation, hour: relation === "quarter to" ? (h % 12) + 1 : h };
}

export function sayTime(h: number, m: number): string {
  const { relation, hour } = spoken(h, m);
  return relation === "o'clock" ? `${hour} o'clock` : `${relation} ${hour}`;
}

/** Clocks: read one ("½ past ___"), and draw one ("Draw ¼ past 9"). */
export function clocks(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): ClockReadQuestion | ClockDrawQuestion {
  const relation = deal("relation", RELATIONS_BY_LEVEL[level]);
  const said = int(rng, 1, 12);
  const m = MINUTE[relation];
  const h = relation === "quarter to" ? ((said + 10) % 12) + 1 : said;
  if (deal("kind", ["read", "draw"]) === "read") {
    return { topic: "clocks", kind: "clock-read", prompt: "What time does the clock show?", h, m, relations: RELATIONS_BY_LEVEL[level] };
  }
  return { topic: "clocks", kind: "clock-draw", prompt: `Draw the hands to show ${sayTime(h, m)}.`, h, m };
}

/** Kept for the review screen: the coin answer written out. */
export function coinsText(coins: readonly number[]): string {
  return [...coins].sort((a, b) => b - a).map(money).join(" + ");
}
