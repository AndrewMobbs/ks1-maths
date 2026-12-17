import type { ChoiceQuestion, Level, NumberQuestion, Rng, Shape2D, Shape3D } from "../types.ts";
import { pick, shuffled, type Deal, randomDeal } from "../util.ts";

/**
 * Properties of shape, from the Year 1 and 2 curriculum: name 2D and 3D shapes, count sides and
 * corners, faces, edges and vertices, spot a vertical line of symmetry, and say what shape a face is.
 */
const SIDES: Partial<Record<Shape2D, number>> = { triangle: 3, square: 4, rectangle: 4, pentagon: 5, hexagon: 6, octagon: 8 };

/** Faces, edges and vertices of the shapes with only flat faces. */
export const SOLID: Partial<Record<Shape3D, { faces: number; edges: number; vertices: number }>> = {
  cube: { faces: 6, edges: 12, vertices: 8 },
  cuboid: { faces: 6, edges: 12, vertices: 8 },
  pyramid: { faces: 5, edges: 8, vertices: 5 },
  prism: { faces: 5, edges: 9, vertices: 6 },
};

const NAME_3D: Record<Shape3D, string> = {
  cube: "cube", cuboid: "cuboid", sphere: "sphere", cylinder: "cylinder", cone: "cone", pyramid: "pyramid", prism: "prism",
};

const FLAT: Record<Level, Shape2D[]> = {
  buffalo: ["circle", "triangle", "square", "rectangle"],
  capybara: ["circle", "triangle", "square", "rectangle", "pentagon", "hexagon"],
  baboon: ["circle", "triangle", "square", "rectangle", "pentagon", "hexagon", "octagon"],
};
const SOLIDS: Record<Level, Shape3D[]> = {
  buffalo: ["cube", "sphere", "cylinder", "cone"],
  capybara: ["cube", "cuboid", "sphere", "cylinder", "cone", "pyramid"],
  baboon: ["cube", "cuboid", "sphere", "cylinder", "cone", "pyramid", "prism"],
};

/** Shapes drawn with a dashed upright line through the middle, and whether it is a line of symmetry. */
const SYMMETRY: { shape: Shape2D; yes: boolean }[] = [
  { shape: "triangle", yes: true },
  { shape: "square", yes: true },
  { shape: "rectangle", yes: true },
  { shape: "pentagon", yes: true },
  { shape: "hexagon", yes: true },
  { shape: "kite", yes: true },
  { shape: "right-triangle", yes: false },
  { shape: "parallelogram", yes: false },
  { shape: "l-shape", yes: false },
];

/** What shape a face is. */
const FACE_SHAPES: { prompt: string; answer: string }[] = [
  { prompt: "What shape are the faces of a cube?", answer: "square" },
  { prompt: "What shape are the two flat faces of a cylinder?", answer: "circle" },
  { prompt: "What shape is the flat face of a cone?", answer: "circle" },
  { prompt: "What shape is the bottom face of this pyramid?", answer: "square" },
  { prompt: "What shape are the sloping faces of this pyramid?", answer: "triangle" },
  { prompt: "What shape are the two end faces of this prism?", answer: "triangle" },
];

const choice = (prompt: string, answer: string, wrong: string[], rng: Rng, extra: Partial<ChoiceQuestion> = {}): ChoiceQuestion => ({
  topic: "shape-properties",
  kind: "choice",
  prompt,
  options: shuffled(rng, [answer, ...shuffled(rng, wrong.filter((w) => w !== answer)).slice(0, 3)]),
  answer,
  ...extra,
});

const number = (prompt: string, answer: number, extra: Partial<NumberQuestion> = {}): NumberQuestion => ({
  topic: "shape-properties",
  kind: "number",
  prompt,
  answer,
  ...extra,
});

export function shapeProperties(level: Level, rng: Rng, deal: Deal = randomDeal(rng)): NumberQuestion | ChoiceQuestion {
  const form = deal("form", {
    buffalo: ["name2d", "name2d", "name3d", "name3d", "sides"],
    capybara: ["name2d", "name3d", "sides", "corners", "faces", "symmetry"],
    baboon: ["name2d", "name3d", "sides", "faces", "edges", "vertices", "symmetry", "face-shape"],
  }[level]);

  switch (form) {
    case "name2d": {
      const shape = pick(rng, FLAT[level]);
      return choice("What is the name of this shape?", shape, FLAT[level].length >= 4 ? FLAT[level] : FLAT.capybara, rng, { figure: { kind: "shape2d", shape } });
    }
    case "name3d": {
      const shape = pick(rng, SOLIDS[level]);
      // A cube is never offered beside a cuboid unless the level knows both.
      return choice("What is the name of this shape?", NAME_3D[shape], SOLIDS[level].map((s) => NAME_3D[s]), rng, { figure: { kind: "shape3d", shape } });
    }
    case "sides":
    case "corners": {
      const shape = pick(rng, FLAT[level].filter((s) => SIDES[s] !== undefined));
      return number(`How many ${form} does this shape have?`, SIDES[shape]!, { figure: { kind: "shape2d", shape } });
    }
    case "faces":
    case "edges":
    case "vertices": {
      const shapes = SOLIDS[level].filter((s) => SOLID[s] !== undefined);
      const shape = pick(rng, shapes);
      return number(`How many ${form} does this ${NAME_3D[shape]} have?`, SOLID[shape]![form], { figure: { kind: "shape3d", shape } });
    }
    case "symmetry": {
      const { shape, yes } = pick(rng, SYMMETRY);
      return {
        topic: "shape-properties",
        kind: "choice",
        prompt: "Is the dashed line a line of symmetry?",
        figure: { kind: "shape2d", shape, line: true },
        options: ["Yes", "No"],
        answer: yes ? "Yes" : "No",
      };
    }
    default: {
      const { prompt, answer } = pick(rng, FACE_SHAPES);
      const solid: Shape3D = prompt.includes("cube") ? "cube" : prompt.includes("cylinder") ? "cylinder" : prompt.includes("cone") ? "cone" : prompt.includes("pyramid") ? "pyramid" : "prism";
      return choice(prompt, answer, ["square", "circle", "triangle", "rectangle"], rng, { figure: { kind: "shape3d", shape: solid } });
    }
  }
}
