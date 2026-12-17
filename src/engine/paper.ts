import { arithmetic } from "./topics/arithmetic.ts";
import { graphs } from "./topics/graphs.ts";
import { clocks, moneyQuestion, shapes } from "./topics/measures.ts";
import { numberBonds, numberWords, oddEven, ordering, sequences } from "./topics/numbers.ts";
import { wordProblems } from "./topics/word-problems.ts";
import { fractions } from "./topics/fractions.ts";
import { placeValue } from "./topics/place-value.ts";
import { timesTables } from "./topics/times-tables.ts";
import { tallies } from "./topics/tallies.ts";
import { measuring } from "./topics/measures-curriculum.ts";
import { shapeProperties } from "./topics/shape-properties.ts";
import { position } from "./topics/position.ts";
import { Dealer, shuffled, type Deal } from "./util.ts";
import { answerText } from "./grade.ts";
import { EXAM_LENGTH, TOPIC_ROUND_LENGTH, type Level, type Mode, type Question, type Rng, type TopicId } from "./types.ts";

export interface Topic {
  id: TopicId;
  name: string;
  /**
   * One line for the grown-up choosing, e.g. "16 + 7, 42 − 7". Where the level changes what is
   * asked, one per animal, so a tile never promises Buffalo a Baboon question.
   */
  blurb: string | Record<Level, string>;
  make: (level: Level, rng: Rng, deal?: Deal) => Question;
}

/**
 * In the order a practice paper asks them: number first, then calculation, fractions, money,
 * shape and measures, time, and data.
 */
export const TOPICS: readonly Topic[] = [
  { id: "ordering", name: "Ordering numbers", blurb: "smallest to largest", make: ordering },
  { id: "place-value", name: "Place value", blurb: "tens and ones, < > =", make: placeValue },
  { id: "sequences", name: "Number sequences", blurb: "missing and next numbers", make: sequences },
  { id: "arithmetic", name: "Adding and taking away", blurb: { buffalo: "8 + 5, 3 + ? = 8", capybara: "16 + 7, 42 − 7", baboon: "48 + 65, 72 − 37" }, make: arithmetic },
  { id: "word-problems", name: "Word problems", blurb: "stories with sums", make: wordProblems },
  { id: "times-tables", name: "Times tables", blurb: { buffalo: "2s and 10s, double, half", capybara: "2, 5 and 10 × and ÷", baboon: "2, 3, 5 and 10 × and ÷" }, make: timesTables },
  { id: "number-words", name: "Numbers in words", blurb: { buffalo: "fourteen", capybara: "sixty-eight", baboon: "seven hundred and six" }, make: numberWords },
  { id: "odd-even", name: "Odd and even", blurb: { buffalo: "circle the even numbers", capybara: "circle the odd or even", baboon: "circle the odd or even" }, make: oddEven },
  { id: "number-bonds", name: "Number bonds", blurb: { buffalo: "pairs that make 10", capybara: "pairs that make 20 or 100", baboon: "pairs that make 100 or 1000" }, make: numberBonds },
  { id: "fractions", name: "Fractions", blurb: { buffalo: "halves and quarters", capybara: "halves, thirds, quarters", baboon: "halves, thirds, quarters, ²⁄₄" }, make: fractions },
  { id: "money", name: "Money", blurb: "pay with coins", make: moneyQuestion },
  { id: "shapes", name: "Counting cubes", blurb: "cuboids", make: shapes },
  { id: "shape-properties", name: "2D and 3D shapes", blurb: "names, sides, faces", make: shapeProperties },
  { id: "measures", name: "Measuring", blurb: "rulers, jugs, scales", make: measuring },
  { id: "clocks", name: "Clocks", blurb: "read and draw the time", make: clocks },
  { id: "position", name: "Position and direction", blurb: "turns, left and right", make: position },
  { id: "graphs", name: "Block graphs", blurb: "read and draw", make: graphs },
  { id: "tallies", name: "Tally charts", blurb: "read and make tallies", make: tallies },
];

export const topic = (id: TopicId): Topic => TOPICS.find((t) => t.id === id)!;

/** A topic's one-line description for the chosen animal. */
export const blurbFor = (t: Topic, level: Level): string => (typeof t.blurb === "string" ? t.blurb : t.blurb[level]);

/**
 * The practice paper: one question of each of the fourteen core topics, two of the four shape,
 * measures, position and tally topics chosen at random, and four more sums, so that the paper
 * is mostly number and calculation, as KS1 papers are. 14 + 2 + 4 = 20.
 */
export const EXAM_ROTATING: TopicId[] = ["shape-properties", "measures", "position", "tallies"];
const EXAM_EXTRAS: TopicId[] = ["arithmetic", "arithmetic", "word-problems", "sequences"];
const EXAM_ROTATING_COUNT = 2;

/**
 * What makes two questions the same to a child: the same words, the same sum, the same answer.
 * Not the order the options are shuffled into, nor where the shaded parts fall — a round that
 * asks "which fraction is the same as ½?" twice has asked it twice, whatever order the four
 * options came in.
 */
export function sameness(q: Question): string {
  const sum = q.kind === "number" || q.kind === "choice" ? `${q.before ?? ""}|${q.after ?? ""}` : "";
  // The picture is part of the question (a 2×2×2 cuboid is not a 4×2×1 one), except where the
  // shaded parts happen to fall: ¾ of a circle is ¾ of a circle.
  const f = q.figure;
  const picture = !f ? "" : f.kind === "parts" ? `${f.shape}/${f.parts}/${f.shaded.length}` : JSON.stringify(f);
  const shape = q.kind === "shade" ? `${q.shape}/${q.parts}` : "";
  return `${q.topic}|${q.prompt}|${sum}|${answerText(q)}|${picture}|${shape}`;
}

/**
 * A question not already in the round. A repeat is thrown away and what it drew from the dealer
 * goes back, so the retry asks the same kind of question with new numbers. If that kind has run
 * out of new questions, later retries let the dealer move on to the next kind.
 */
function fresh(make: (deal: Deal) => Question, seen: Set<string>, dealer: Dealer, watch?: Watch): Question {
  let q = make(dealer.deal);
  for (let i = 0; i < 200 && seen.has(sameness(q)); i++) {
    if (i < 50) dealer.rollback();
    else dealer.commit();
    q = make(dealer.deal);
  }
  seen.add(sameness(q));
  for (const { key, value, options } of dealer.commit()) watch?.(q.topic, key, value, options);
  return q;
}

/** For tests: told each choice a kept question was dealt. */
export type Watch = (topic: TopicId, key: string, value: unknown, options: readonly unknown[]) => void;

/**
 * A round: a set of questions of one topic (8, 10 or 12 by level), or the twenty-question practice paper. The paper
 * runs topic by topic, in the order of TOPICS, as a printed paper would.
 */
export function buildRound(mode: Mode, level: Level, rng: Rng, watch?: Watch): Question[] {
  const seen = new Set<string>();
  // One dealer per topic, so each topic's kinds of question come round in turn.
  const dealers = new Map<TopicId, Dealer>();
  const dealer = (id: TopicId): Dealer => dealers.get(id) ?? dealers.set(id, new Dealer(rng)).get(id)!;
  if (mode.kind === "topic") {
    const t = topic(mode.topic);
    return Array.from({ length: TOPIC_ROUND_LENGTH[level] }, () => fresh((deal) => t.make(level, rng, deal), seen, dealer(t.id), watch));
  }
  const core = TOPICS.map((t) => t.id).filter((id) => !EXAM_ROTATING.includes(id));
  const rotating = shuffled(rng, EXAM_ROTATING).slice(0, EXAM_ROTATING_COUNT);
  const ids = [...core, ...rotating, ...EXAM_EXTRAS];
  if (ids.length !== EXAM_LENGTH) throw new Error("the exam recipe does not add up to the exam length");
  const order = (id: TopicId): number => TOPICS.findIndex((t) => t.id === id);
  // Shuffle first so equal topics land in a random order, then sort by paper position.
  return shuffled(rng, ids)
    .sort((a, b) => order(a) - order(b))
    .map((id) => fresh((deal) => topic(id).make(level, rng, deal), seen, dealer(id), watch));
}
