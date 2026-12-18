/**
 * The three difficulty levels, named for the three animals. Baboon is the standard of a
 * Year 2 (end of KS1) test paper; Capybara is a step below it and Buffalo a step below that.
 */
export type Level = "buffalo" | "capybara" | "baboon";
export const LEVELS: readonly Level[] = ["buffalo", "capybara", "baboon"];

/** The kinds of KS1 maths question, one generator each. */
export type TopicId =
  | "ordering"
  | "place-value"
  | "sequences"
  | "arithmetic"
  | "word-problems"
  | "times-tables"
  | "number-words"
  | "odd-even"
  | "number-bonds"
  | "fractions"
  | "money"
  | "shapes"
  | "clocks"
  | "graphs"
  | "tallies"
  | "measures"
  | "shape-properties"
  | "position";

export type Rng = () => number;

/** How a clock time is said in words: "half past 4", "quarter to 9". */
export type Relation = "o'clock" | "quarter past" | "half past" | "quarter to";
export const RELATIONS: readonly Relation[] = ["o'clock", "quarter past", "half past", "quarter to"];

/** A picture that sits above the answer area. */
export type Figure =
  | { kind: "numbers"; items: number[] }
  | { kind: "cuboid"; w: number; d: number; h: number }
  | { kind: "clock"; h: number; m: number }
  | { kind: "graph"; categories: string[]; icons: string[]; counts: number[]; max: number }
  | { kind: "pictures"; categories: string[]; icons: string[]; counts: number[] }
  /** A shape cut into equal parts, some shaded. */
  | { kind: "parts"; shape: PartShape; parts: number; shaded: number[] }
  /** Dots in rows and columns: 3 rows of 5. */
  | { kind: "array"; rows: number; cols: number }
  /** A number line from `from` to `to`, a tick every `step`, numbers written at `labels`, an arrow at `at`. */
  | { kind: "numberline"; from: number; to: number; step: number; labels: number[]; at: number }
  /** A tally chart: one row of tally marks per category. One category and no names: a single tally. */
  | { kind: "tally"; categories: string[]; icons: string[]; counts: number[] }
  /** Something lying along a centimetre ruler, from `from` to `to`. */
  | { kind: "ruler"; length: number; from: number; to: number; thing: string }
  /** A measuring jug, a thermometer or a dial of weighing scales, showing `value`. */
  | { kind: "gauge"; instrument: Instrument; max: number; step: number; labelEvery: number; value: number; unit: string }
  /** A flat shape, maybe with a dashed upright line through its middle. */
  | { kind: "shape2d"; shape: Shape2D; line?: boolean }
  | { kind: "shape3d"; shape: Shape3D }
  /** A big arrow pointing up, right, down or left (degrees clockwise from up). */
  | { kind: "arrow"; dir: number }
  /** A grid of pictures, row by row. */
  | { kind: "grid"; cols: number; cells: string[] }
  /** A row of pictures with a question mark after it: a repeating pattern. */
  | { kind: "pattern"; items: string[] };

export type Instrument = "jug" | "thermometer" | "scales";
export type Shape2D =
  | "circle" | "triangle" | "square" | "rectangle" | "pentagon" | "hexagon" | "octagon"
  | "right-triangle" | "parallelogram" | "l-shape" | "kite";
export type Shape3D = "cube" | "cuboid" | "sphere" | "cylinder" | "cone" | "pyramid" | "prism";

/** How a shape is cut into equal parts: strips of a bar, slices of a circle, quarters of a square. */
export type PartShape = "bar" | "circle" | "grid";

interface Base {
  topic: TopicId;
  /** The instruction, as it would be printed on a test paper. */
  prompt: string;
  figure?: Figure;
  /** A picture of the story, to look at but not to count. */
  scene?: Scene;
}

/**
 * What a story is about, drawn above the answer: one of each thing, never as many as the story
 * says, and never the coin being paid with, so the picture gives nothing away.
 */
export interface Scene {
  items: SceneItem[];
}
export interface SceneItem {
  icon: string;
  /** A price tag, shown only when the price is in the question. */
  tag?: string;
  /** Colour swatches, for "red, yellow and blue …". */
  colours?: string[];
}

/** One number typed into one box, with text either side: `14 − [  ] = 6`. */
export interface NumberQuestion extends Base {
  kind: "number";
  before?: string;
  after?: string;
  answer: number;
}

/** A row of boxes, some given, some blank: number sequences. `null` cells are the blanks. */
export interface BoxesQuestion extends Base {
  kind: "boxes";
  cells: (number | null)[];
  /** The value of every cell, blanks included. */
  full: number[];
}

/** Put the numbers in order, smallest first. */
export interface OrderQuestion extends Base {
  kind: "order";
  items: number[];
}

/** Tap to circle: every even (or odd) number, or the two that make 1000. */
export interface SelectQuestion extends Base {
  kind: "select";
  items: number[];
  /** Indices into `items` that must be circled — no more, no fewer. */
  answer: number[];
  /** When set, the child must pick exactly this many before checking. */
  exactly?: number;
}

/** Pay exactly `target` pence with exactly `count` coins. */
export interface CoinsQuestion extends Base {
  kind: "coins";
  target: number;
  count: number;
  /** One way to do it, for the review screen. */
  example: number[];
}

/** Read the clock: pick the words and type the hour. */
export interface ClockReadQuestion extends Base {
  kind: "clock-read";
  h: number;
  m: number;
  /** The phrases offered: only the ones this level has learned. */
  relations: Relation[];
}

/** Draw the time: drag the two hands. */
export interface ClockDrawQuestion extends Base {
  kind: "clock-draw";
  h: number;
  m: number;
}

/** Colour in a block graph from a set of pictures. */
export interface GraphDrawQuestion extends Base {
  kind: "graph-draw";
  categories: string[];
  icons: string[];
  counts: number[];
  max: number;
}

/** Pick one of a few answers: <, > or =; which fraction is shaded. */
export interface ChoiceQuestion extends Base {
  kind: "choice";
  options: string[];
  answer: string;
  /** Text either side of the answer box: `36 [ ] 63`. */
  before?: string;
  after?: string;
}

/** Tap the parts of a shape to shade a fraction of it. */
export interface ShadeQuestion extends Base {
  kind: "shade";
  shape: PartShape;
  parts: number;
  /** How many parts must be shaded — which ones does not matter. */
  need: number;
}

/** Make a tally of `need` by tapping in the marks. */
export interface TallyQuestion extends Base {
  kind: "tally";
  need: number;
}

export type Question =
  | NumberQuestion
  | TallyQuestion
  | ChoiceQuestion
  | ShadeQuestion
  | BoxesQuestion
  | OrderQuestion
  | SelectQuestion
  | CoinsQuestion
  | ClockReadQuestion
  | ClockDrawQuestion
  | GraphDrawQuestion;

/** What the child gave, shaped by the question kind. */
export type Response =
  | { kind: "number"; value: number }
  | { kind: "boxes"; values: number[] }
  | { kind: "choice"; value: string }
  | { kind: "tally"; marks: number }
  | { kind: "shade"; parts: number[] }
  | { kind: "order"; values: number[] }
  | { kind: "select"; indices: number[] }
  | { kind: "coins"; coins: number[] }
  | { kind: "clock-read"; relation: Relation; hour: number }
  /** Hand angles in degrees clockwise from the twelve. */
  | { kind: "clock-draw"; hourAngle: number; minuteAngle: number }
  | { kind: "graph-draw"; counts: number[] };

/** What the player chose on the splash: one topic for a dozen, or the 20-question paper. */
export type Mode = { kind: "topic"; topic: TopicId } | { kind: "exam" };

/** Questions in a round of one kind: fewer for the younger animals. */
export const TOPIC_ROUND_LENGTH: Record<Level, number> = { buffalo: 8, capybara: 10, baboon: 12 };
export const EXAM_LENGTH = 20;
