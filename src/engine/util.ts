import { pick, shuffled } from "./rng.ts";
import type { Level, Rng } from "./types.ts";

export { pick, shuffled };

/** A whole number from `lo` to `hi`, both included. */
export function int(rng: Rng, lo: number, hi: number): number {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

/** Pick by level from a per-level table. */
export function byLevel<T>(level: Level, table: Record<Level, T>): T {
  return table[level];
}

/**
 * `n` distinct values from `make`, tried until they differ. `make` must be able to produce
 * at least `n` different values, or this throws rather than spinning forever.
 */
export function distinct(rng: Rng, n: number, make: (rng: Rng) => number, accept: (xs: number[], x: number) => boolean = () => true): number[] {
  const out: number[] = [];
  for (let tries = 0; out.length < n; tries++) {
    if (tries > 10_000) throw new Error(`could not find ${n} distinct values`);
    const x = make(rng);
    if (!out.includes(x) && accept(out, x)) out.push(x);
  }
  return out;
}

/** Try `make` until `ok` says yes. Generators use it to reject the odd unlucky draw. */
export function until<T>(rng: Rng, make: (rng: Rng) => T, ok: (x: T) => boolean): T {
  for (let tries = 0; tries < 10_000; tries++) {
    const x = make(rng);
    if (ok(x)) return x;
  }
  throw new Error("generator could not satisfy its constraint");
}

const ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/**
 * British English, as a test paper writes it: "sixty-eight", "one hundred and fifty",
 * "seven hundred and six". Lower case; the caller capitalises.
 */
export function numberToWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 9999) throw new Error(`no words for ${n}`);
  if (n < 20) return ONES[n]!;
  if (n < 100) {
    const t = TENS[Math.floor(n / 10)]!;
    return n % 10 === 0 ? t : `${t}-${ONES[n % 10]}`;
  }
  if (n < 1000) {
    const h = `${ONES[Math.floor(n / 100)]} hundred`;
    return n % 100 === 0 ? h : `${h} and ${numberToWords(n % 100)}`;
  }
  const th = `${ONES[Math.floor(n / 1000)]} thousand`;
  const rest = n % 1000;
  if (rest === 0) return th;
  return rest < 100 ? `${th} and ${numberToWords(rest)}` : `${th} ${numberToWords(rest)}`;
}

export function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Pence the way a child writes them: 26p, £1, £1.20. */
export function money(pence: number): string {
  if (pence < 100) return `${pence}p`;
  const pounds = Math.floor(pence / 100);
  const p = pence % 100;
  return p === 0 ? `£${pounds}` : `£${pounds}.${String(p).padStart(2, "0")}`;
}

/** The minus sign a test paper prints, not a hyphen. */
export const MINUS = "−";

/**
 * How a generator chooses what kind of question to ask: `deal("form", ["ruler", "gauge", "unit"])`.
 * On its own a question picks at random. In a round, buildRound deals from a shuffled deck per
 * choice, so a round of twelve sees every kind in its share instead of, by bad luck, none of one.
 */
export type Deal = <T>(key: string, options: readonly T[]) => T;

/** The deal for a lone question: just a random pick. */
export const randomDeal =
  (rng: Rng): Deal =>
  (_key, options) =>
    pick(rng, options);

/**
 * Deals each choice from a deck: a shuffled copy of its options, refilled when it runs out. What a
 * rejected question drew goes back on top with `rollback`, so the retry asks the same kind again.
 */
export class Dealer {
  private decks = new Map<string, unknown[]>();
  private drawn: { deck: string; key: string; value: unknown; options: readonly unknown[] }[] = [];

  private rng: Rng;

  constructor(rng: Rng) {
    this.rng = rng;
  }

  deal: Deal = <T>(key: string, options: readonly T[]): T => {
    const k = `${key}\u0000${JSON.stringify(options)}`;
    let deck = this.decks.get(k);
    if (!deck || deck.length === 0) {
      deck = shuffled(this.rng, options);
      this.decks.set(k, deck);
    }
    const value = deck.shift() as T;
    this.drawn.push({ deck: k, key, value, options });
    return value;
  };

  /** The question was kept: what it drew is gone from the decks. Returns what it drew. */
  commit(): { key: string; value: unknown; options: readonly unknown[] }[] {
    const drawn = this.drawn;
    this.drawn = [];
    return drawn;
  }

  /** The question was thrown away: put what it drew back on top, in order. */
  rollback(): void {
    for (const { deck, value } of this.drawn.reverse()) this.decks.get(deck)!.unshift(value);
    this.drawn = [];
  }
}
