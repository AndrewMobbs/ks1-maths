import type { Level, NumberQuestion, Rng } from "../types.ts";
import { capitalise, int, pick, shuffled, until, type Deal, randomDeal } from "../util.ts";

/**
 * Word problems: a short story with one sum in it. Each template is one way of
 * telling a sum; the level decides which templates appear and how big the numbers are.
 */

interface Person {
  name: string;
  they: string; // he / she
  their: string;
}

const PEOPLE: Person[] = [
  { name: "Amy", they: "she", their: "her" },
  { name: "Ben", they: "he", their: "his" },
  { name: "Chloe", they: "she", their: "her" },
  { name: "David", they: "he", their: "his" },
  { name: "Ella", they: "she", their: "her" },
  { name: "Finn", they: "he", their: "his" },
  { name: "Grace", they: "she", their: "her" },
  { name: "Harry", they: "he", their: "his" },
  { name: "Isla", they: "she", their: "her" },
  { name: "Jack", they: "he", their: "his" },
  { name: "Maya", they: "she", their: "her" },
  { name: "Noah", they: "he", their: "his" },
  { name: "Ruby", they: "she", their: "her" },
  { name: "Sam", they: "he", their: "his" },
  { name: "Zara", they: "she", their: "her" },
  { name: "Leo", they: "he", their: "his" },
];

/** Things that come in colours and live in a box. */
const BOX_THINGS = [
  { thing: "bean bags", place: "a box" },
  { thing: "balloons", place: "a bag" },
  { thing: "pencils", place: "a pot" },
  { thing: "beads", place: "a jar" },
  { thing: "counters", place: "a tub" },
  { thing: "bricks", place: "a basket" },
];
const COLOURS = ["red", "yellow", "blue", "green", "orange", "purple", "pink"];

/** Things a child has, loses and is given. */
const OWNED = ["marbles", "stickers", "sweets", "shells", "cards", "conkers", "badges"];

/** Places where people come and go. */
const PLACES = [
  { place: "In a school there are", who: "children", go: "leave", left: "left in the school" },
  { place: "On a big ship there are", who: "people", go: "get off", left: "still on the ship" },
  { place: "In a library there are", who: "books", go: "are borrowed", left: "still in the library" },
  { place: "In a car park there are", who: "cars", go: "drive away", left: "still in the car park" },
];

const GROUPS = [
  { group: "bags", thing: "apples", each: "in each bag" },
  { group: "boxes", thing: "cakes", each: "in each box" },
  { group: "packs", thing: "pens", each: "in each pack" },
  { group: "vases", thing: "flowers", each: "in each vase" },
  { group: "plates", thing: "biscuits", each: "on each plate" },
];

const SHOP = ["a pencil", "a rubber", "a ruler", "a sticker", "an apple", "a comic", "a toy car", "a yo-yo"];

type Template = (level: Level, rng: Rng) => NumberQuestion;

const story = (prompt: string, answer: number, unit: string): NumberQuestion => ({
  topic: "word-problems",
  kind: "number",
  prompt,
  answer,
  after: unit,
});

const person = (rng: Rng): Person => pick(rng, PEOPLE);
const two = (rng: Rng): [Person, Person] => shuffled(rng, PEOPLE).slice(0, 2) as [Person, Person];

/** In a box there are 9 red, 6 yellow and 5 blue bean bags. How many altogether? */
const threeColours: Template = (level, rng) => {
  const { thing, place } = pick(rng, BOX_THINGS);
  const [c1, c2, c3] = shuffled(rng, COLOURS);
  const [lo, hi] = { buffalo: [2, 5], capybara: [2, 9], baboon: [4, 12] }[level];
  const [a, b, c] = [int(rng, lo, hi), int(rng, lo, hi), int(rng, lo, hi)];
  return story(
    `In ${place} there are ${a} ${c1} ${thing}, ${b} ${c2} ${thing} and ${c} ${c3} ${thing}. How many ${thing} are there altogether?`,
    a + b + c,
    thing,
  );
};

/** David had 20 marbles but lost 4. How many has he left? */
const lost: Template = (level, rng) => {
  const p = person(rng);
  const thing = pick(rng, OWNED);
  const [a, b] = {
    buffalo: () => until(rng, (r) => [int(r, 5, 20), int(r, 1, 5)], ([x, y]) => y! < x!),
    capybara: () => until(rng, (r) => [int(r, 15, 50), int(r, 3, 9)], ([x, y]) => (x! % 10) < y!),
    baboon: () => until(rng, (r) => [int(r, 20, 99), int(r, 6, 29)], ([x, y]) => (x! % 10) < (y! % 10) && y! < x!),
  }[level]() as [number, number];
  const verb = pick(rng, ["lost", "gave away"]);
  return story(`${p.name} had ${a} ${thing} but ${verb} ${b}. How many ${thing} has ${p.they} got left?`, a - b, thing);
};

/** Amy has 12 stickers. Ben gives her 7 more. How many has she got now? */
const given: Template = (level, rng) => {
  const [p, q] = two(rng);
  const thing = pick(rng, OWNED);
  const [a, b] = {
    buffalo: () => until(rng, (r) => [int(r, 2, 12), int(r, 1, 8)], ([x, y]) => x! + y! <= 20),
    capybara: () => until(rng, (r) => [int(r, 11, 40), int(r, 3, 9)], ([x, y]) => (x! % 10) + y! >= 10),
    baboon: () => until(rng, (r) => [int(r, 25, 75), int(r, 12, 39)], ([x, y]) => (x! % 10) + (y! % 10) >= 10 && x! + y! < 100),
  }[level]() as [number, number];
  const pronoun = p.they === "she" ? "her" : "him";
  return story(`${p.name} has ${a} ${thing}. ${q.name} gives ${pronoun} ${b} more. How many ${thing} has ${p.name} got now?`, a + b, thing);
};

/** Amy has 15 sweets and Ben has 9. How many more has Amy got? */
const difference: Template = (level, rng) => {
  const [p, q] = two(rng);
  const thing = pick(rng, OWNED);
  const [a, b] = {
    buffalo: () => until(rng, (r) => [int(r, 4, 15), int(r, 1, 10)], ([x, y]) => x! > y!),
    capybara: () => until(rng, (r) => [int(r, 12, 30), int(r, 5, 20)], ([x, y]) => x! > y! + 2),
    baboon: () => until(rng, (r) => [int(r, 30, 90), int(r, 12, 60)], ([x, y]) => x! > y! + 5),
  }[level]() as [number, number];
  return story(`${p.name} has ${a} ${thing} and ${q.name} has ${b}. How many more ${thing} has ${p.name} got than ${q.name}?`, a - b, thing);
};

/** In a school there are 401 children. During the year, 5 children leave. How many are left? */
const leaving: Template = (level, rng) => {
  const { place, who, go, left } = pick(rng, PLACES);
  // A hundreds number (401 − 5) is a stretch question: Baboon gets one only some of the time,
  // a two-digit one the rest.
  const [a, b] =
    level === "baboon" && rng() < 0.5
      ? until(rng, (r) => [int(r, 1, 9) * 100 + int(r, 0, 4), int(r, 3, 9)], ([x, y]) => (x! % 10) < y!) as [number, number]
      : until(rng, (r) => [int(r, 30, 99), int(r, 3, 9)], ([x, y]) => (x! % 10) < y!) as [number, number];
  const verb = go === "are borrowed" ? `${b} ${who} are borrowed` : `${b} ${who} ${go}`;
  return story(`${place} ${a} ${who}. Then ${verb}. How many ${who} are ${left}?`, a - b, who);
};

/** There are 4 bags with 5 apples in each bag. How many apples? (2, 5 and 10 times tables) */
const groupsOf: Template = (level, rng) => {
  const { group, thing, each } = pick(rng, GROUPS);
  const size = pick(rng, level === "capybara" ? [2, 10] : [2, 5, 10]);
  const n = int(rng, 2, level === "capybara" ? 5 : 10);
  return story(`There are ${n} ${group} with ${size} ${thing} ${each}. How many ${thing} are there altogether?`, n * size, thing);
};

/** 20 sweets are shared equally between 5 children. How many does each child get? */
const sharing: Template = (_level, rng) => {
  const ways = pick(rng, [2, 5, 10]);
  const each = int(rng, 2, ways === 10 ? 5 : 10);
  const thing = pick(rng, OWNED);
  return story(`${ways * each} ${thing} are shared equally between ${ways} children. How many ${thing} does each child get?`, each, thing);
};

/** A comic costs 45p. Ella pays with a 50p coin. How much change does she get? */
const change: Template = (_level, rng) => {
  const p = person(rng);
  const coin = pick(rng, [20, 50, 100]);
  const cost = until(rng, (r) => int(r, 5, coin - 1), (c) => c % 5 !== 0 || rng() < 0.4);
  const coinText = coin === 100 ? "£1 coin" : `${coin}p coin`;
  return story(
    `${capitalise(pick(rng, SHOP))} costs ${cost}p. ${p.name} pays with a ${coinText}. How much change does ${p.they} get?`,
    coin - cost,
    "p",
  );
};

const TEMPLATES: Record<Level, Template[]> = {
  buffalo: [threeColours, lost, given, difference],
  capybara: [threeColours, lost, given, difference, leaving, groupsOf],
  baboon: [threeColours, threeColours, lost, lost, given, difference, leaving, groupsOf, sharing, change],
};

export function wordProblems(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): NumberQuestion {
  return deal("template", TEMPLATES[level])(level, rng);
}
