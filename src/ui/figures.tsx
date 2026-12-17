import { rngFromSeed } from "../engine/rng.ts";
import { shuffled } from "../engine/util.ts";
import type { Figure, PartShape } from "../engine/types.ts";
import { Clock } from "./clock.tsx";
import { Arrow, Gauge, Pattern, PictureGrid, Ruler, Shape2DView, Shape3DView, TallyChart } from "./figures2.tsx";

/** The picture above a question: a cuboid, a clock, a block graph, a jumble of animals. */
export function FigureView({ figure }: { figure: Figure }) {
  switch (figure.kind) {
    case "cuboid":
      return <Cuboid w={figure.w} d={figure.d} h={figure.h} />;
    case "clock":
      return <Clock h={figure.h} m={figure.m} size={280} />;
    case "graph":
      return <BlockGraph categories={figure.categories} icons={figure.icons} counts={figure.counts} max={figure.max} />;
    case "pictures":
      return <Pictures categories={figure.categories} icons={figure.icons} counts={figure.counts} />;
    case "parts":
      return <Parts shape={figure.shape} parts={figure.parts} shaded={figure.shaded} />;
    case "array":
      return <DotArray rows={figure.rows} cols={figure.cols} />;
    case "numberline":
      return <NumberLine {...figure} />;
    case "tally":
      return <TallyChart categories={figure.categories} icons={figure.icons} counts={figure.counts} />;
    case "ruler":
      return <Ruler {...figure} />;
    case "gauge":
      return <Gauge {...figure} />;
    case "shape2d":
      return <Shape2DView shape={figure.shape} line={figure.line} />;
    case "shape3d":
      return <Shape3DView shape={figure.shape} />;
    case "arrow":
      return <Arrow dir={figure.dir} />;
    case "grid":
      return <PictureGrid cols={figure.cols} cells={figure.cells} />;
    case "pattern":
      return <Pattern items={figure.items} />;
    case "numbers":
      return (
        <div class="number-row">
          {figure.items.map((n) => (
            <span class="number-row__item">{n}</span>
          ))}
        </div>
      );
  }
}

/**
 * A cuboid of unit cubes, in the usual oblique view: the front face square on,
 * the top and the right side slanting back. Only the outside is drawn — counting the cubes you
 * cannot see is the point of the question.
 */
export function Cuboid({ w, d, h }: { w: number; d: number; h: number }) {
  const s = 52;
  const dx = s * 0.55;
  const dy = -s * 0.45;
  const x0 = 10;
  const y0 = 10 + h * s - d * dy;
  const top = y0 - h * s;
  const xr = x0 + w * s;
  const width = x0 + w * s + d * dx + 10;
  const height = y0 + 10;
  const lines: preact.JSX.Element[] = [];
  const L = (x1: number, y1: number, x2: number, y2: number) =>
    lines.push(<line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#222" stroke-width="2" stroke-linejoin="round" />);
  for (let i = 0; i <= w; i++) L(x0 + i * s, y0, x0 + i * s, top);
  for (let j = 0; j <= h; j++) L(x0, y0 - j * s, xr, y0 - j * s);
  for (let k = 0; k <= d; k++) L(x0 + k * dx, top + k * dy, xr + k * dx, top + k * dy);
  for (let i = 0; i <= w; i++) L(x0 + i * s, top, x0 + i * s + d * dx, top + d * dy);
  for (let k = 0; k <= d; k++) L(xr + k * dx, y0 + k * dy, xr + k * dx, top + k * dy);
  for (let j = 0; j <= h; j++) L(xr, y0 - j * s, xr + d * dx, y0 - j * s + d * dy);
  const poly = (pts: [number, number][], fill: string) => <polygon points={pts.map((p) => p.join(",")).join(" ")} fill={fill} />;
  return (
    <svg class="cuboid" data-testid="cuboid" viewBox={`0 0 ${width} ${height}`} width={Math.min(width, 340)} role="img" aria-label="a cuboid made of cubes">
      {poly([[x0, y0], [xr, y0], [xr, top], [x0, top]], "#ffe9a8")}
      {poly([[x0, top], [xr, top], [xr + d * dx, top + d * dy], [x0 + d * dx, top + d * dy]], "#fff6d6")}
      {poly([[xr, y0], [xr + d * dx, y0 + d * dy], [xr + d * dx, top + d * dy], [xr, top]], "#f2cf6b")}
      {lines}
    </svg>
  );
}

/**
 * A block graph with one picture in each block, numbered up the side and
 * labelled along the bottom. Drawn in SVG so the numbers sit exactly on the lines.
 */
export function BlockGraph({
  categories,
  icons,
  counts,
  max,
  onCell,
  plain,
}: {
  categories: string[];
  icons: string[];
  counts: number[];
  max: number;
  /** When set, every cell can be tapped: tapping sets that column's height. */
  onCell?: (column: number, height: number) => void;
  /** Coloured blocks rather than pictures — the child's own drawing. */
  plain?: boolean;
}) {
  const cell = 48;
  const left = 46;
  const top = 12;
  const bottom = 46;
  const width = left + categories.length * cell + 8;
  const height = top + max * cell + bottom;
  const x = (i: number): number => left + i * cell;
  const y = (row: number): number => top + (max - row) * cell; // top edge of the block at `row` (1-based)
  const cells: preact.JSX.Element[] = [];
  categories.forEach((c, i) => {
    for (let r = 1; r <= max; r++) {
      const filled = counts[i]! >= r;
      cells.push(
        <g
          data-testid={onCell ? "graph-cell" : undefined}
          data-column={i}
          data-row={r}
          class={onCell ? "graph__cell graph__cell--tap" : "graph__cell"}
          onClick={onCell ? () => onCell(i, r) : undefined}
          role={onCell ? "button" : undefined}
          aria-label={onCell ? `${c} ${r}` : undefined}
        >
          <rect x={x(i)} y={y(r)} width={cell} height={cell} fill={filled ? (plain ? "#2f6fd6" : "#fffaf0") : "#fff"} stroke={filled && plain ? "#1d4fa3" : "#bbb"} stroke-width="1.5" />
          {filled && !plain && (
            <text x={x(i) + cell / 2} y={y(r) + cell / 2} text-anchor="middle" dominant-baseline="central" font-size={cell * 0.55}>
              {icons[i]}
            </text>
          )}
        </g>,
      );
    }
  });
  return (
    <svg class="graph" data-testid="graph" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label="block graph">
      {cells}
      <line x1={left} y1={top - 4} x2={left} y2={y(0)} stroke="#111" stroke-width="2.5" />
      <line x1={left} y1={y(0)} x2={x(categories.length) + 4} y2={y(0)} stroke="#111" stroke-width="2.5" />
      {Array.from({ length: max + 1 }, (_, r) => (
        <text x={left - 8} y={y(r)} text-anchor="end" dominant-baseline="central" font-size="15" fill="#111">
          {r}
        </text>
      ))}
      <text transform={`translate(12 ${top + (max * cell) / 2}) rotate(-90)`} text-anchor="middle" dominant-baseline="central" font-size="13" fill="#555">
        Number
      </text>
      {categories.map((c, i) => (
        <g>
          <text x={x(i) + cell / 2} y={y(0) + 16} text-anchor="middle" dominant-baseline="central" font-size="17">
            {icons[i]}
          </text>
          <text x={x(i) + cell / 2} y={y(0) + 36} text-anchor="middle" dominant-baseline="central" font-size={c.length > 6 ? 11 : 12.5} fill="#111">
            {c}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** A jumble of pictures to count, laid out the same way every time for the same question. */
export function Pictures({ categories, icons, counts }: { categories: string[]; icons: string[]; counts: number[] }) {
  const seed = counts.reduce((a, c, i) => a * 7 + c + i, categories.join("").length);
  const rng = rngFromSeed(seed);
  const cols = 6;
  const rows = 5;
  const slots = shuffled(rng, Array.from({ length: cols * rows }, (_, i) => i));
  const items = counts.flatMap((c, i) => Array.from({ length: c }, () => ({ icon: icons[i]!, name: categories[i]! })));
  return (
    <div class="pictures" data-testid="pictures" aria-label="pictures to count">
      {items.map((it, k) => {
        const slot = slots[k]!;
        // The centre of the picture, somewhere in the middle half of its slot: never off the edge.
        const x = ((slot % cols) + 0.25 + rng() * 0.5) / cols;
        const y = (Math.floor(slot / cols) + 0.25 + rng() * 0.5) / rows;
        return (
          <span class="pictures__item" title={it.name} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>
            {it.icon}
          </span>
        );
      })}
    </div>
  );
}

/** UK coins, drawn roughly to scale and in their own metals. */
const COIN_LOOK: Record<number, { mm: number; fill: string; edge: string; text: string; sides?: number; inner?: string }> = {
  1: { mm: 20.3, fill: "#d08a4d", edge: "#9c5a26", text: "#4a2408" },
  2: { mm: 25.9, fill: "#d08a4d", edge: "#9c5a26", text: "#4a2408" },
  5: { mm: 18, fill: "#d9dce0", edge: "#9097a0", text: "#333" },
  10: { mm: 24.5, fill: "#d9dce0", edge: "#9097a0", text: "#333" },
  20: { mm: 21.4, fill: "#d9dce0", edge: "#9097a0", text: "#333", sides: 7 },
  50: { mm: 27.3, fill: "#d9dce0", edge: "#9097a0", text: "#333", sides: 7 },
  100: { mm: 23.4, fill: "#e9c44c", edge: "#a8841a", text: "#4a3a00", sides: 12 },
  200: { mm: 28.4, fill: "#e9c44c", edge: "#a8841a", text: "#333", inner: "#d9dce0" },
};

export function Coin({ value, scale = 2.9 }: { value: number; scale?: number }) {
  const look = COIN_LOOK[value]!;
  const size = look.mm * scale;
  const r = 48;
  const shape = (radius: number, fill: string) =>
    look.sides ? (
      <polygon
        points={Array.from({ length: look.sides }, (_, i) => {
          const a = (i / look.sides!) * Math.PI * 2 - Math.PI / 2;
          return `${50 + radius * Math.cos(a)},${50 + radius * Math.sin(a)}`;
        }).join(" ")}
        fill={fill}
        stroke={look.edge}
        stroke-width="3"
        stroke-linejoin="round"
      />
    ) : (
      <circle cx="50" cy="50" r={radius} fill={fill} stroke={look.edge} stroke-width="3" />
    );
  const label = value >= 100 ? `£${value / 100}` : `${value}p`;
  return (
    <svg class="coin" viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={label}>
      {shape(r, look.fill)}
      {look.inner && <circle cx="50" cy="50" r={r * 0.66} fill={look.inner} />}
      <text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-size={label.length > 2 ? 30 : 36} font-weight="800" fill={look.text}>
        {label}
      </text>
    </svg>
  );
}

/**
 * A shape cut into equal parts — strips of a bar, slices of a circle, quarters of a square —
 * with some shaded. With `onPart`, each part can be tapped.
 */
export function Parts({
  shape,
  parts,
  shaded,
  onPart,
  size = 220,
}: {
  shape: PartShape;
  parts: number;
  shaded: number[];
  onPart?: (i: number) => void;
  size?: number;
}) {
  const fill = (i: number): string => (shaded.includes(i) ? "#f2b33d" : "#fff");
  const piece = (i: number, el: preact.JSX.Element) => (
    <g
      data-testid={onPart ? "part" : undefined}
      data-index={i}
      class={onPart ? "part part--tap" : "part"}
      role={onPart ? "button" : undefined}
      aria-pressed={onPart ? shaded.includes(i) : undefined}
      aria-label={onPart ? `part ${i + 1}` : undefined}
      onClick={onPart ? () => onPart(i) : undefined}
    >
      {el}
    </g>
  );
  const stroke = { stroke: "#111", "stroke-width": 3, "stroke-linejoin": "round" as const };
  if (shape === "bar") {
    const w = Math.min(320, parts * 70);
    const h = 90;
    return (
      <svg class="parts" data-testid="parts" viewBox={`-4 -4 ${w + 8} ${h + 8}`} width={w + 8} height={h + 8} role="img" aria-label={`a bar cut into ${parts} parts`}>
        {Array.from({ length: parts }, (_, i) => piece(i, <rect x={(i * w) / parts} y={0} width={w / parts} height={h} fill={fill(i)} {...stroke} />))}
      </svg>
    );
  }
  if (shape === "grid") {
    const s = size / 2 - 4;
    return (
      <svg class="parts" data-testid="parts" viewBox={`-4 -4 ${size} ${size}`} width={size} height={size} role="img" aria-label="a square cut into 4 parts">
        {Array.from({ length: 4 }, (_, i) => piece(i, <rect x={(i % 2) * s} y={Math.floor(i / 2) * s} width={s} height={s} fill={fill(i)} {...stroke} />))}
      </svg>
    );
  }
  const r = size / 2 - 6;
  const c = size / 2;
  const point = (k: number): string => {
    const a = (k / parts) * Math.PI * 2 - Math.PI / 2;
    return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  };
  return (
    <svg class="parts" data-testid="parts" viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={`a circle cut into ${parts} parts`}>
      {Array.from({ length: parts }, (_, i) =>
        piece(i, <path d={`M ${c} ${c} L ${point(i)} A ${r} ${r} 0 0 1 ${point(i + 1)} Z`} fill={fill(i)} {...stroke} />),
      )}
    </svg>
  );
}

/** Dots in rows: 3 rows of 5. */
export function DotArray({ rows, cols }: { rows: number; cols: number }) {
  const gap = 30;
  return (
    <svg class="array" data-testid="array" viewBox={`0 0 ${cols * gap} ${rows * gap}`} width={cols * gap} height={rows * gap} role="img" aria-label={`${rows} rows of ${cols} dots`}>
      {Array.from({ length: rows * cols }, (_, i) => (
        <circle cx={(i % cols) * gap + gap / 2} cy={Math.floor(i / cols) * gap + gap / 2} r="10" fill="#2f6fd6" />
      ))}
    </svg>
  );
}

/** A number line with ticks, some numbered, and an arrow pointing at the number to read. */
export function NumberLine({ from, to, step, labels, at }: { from: number; to: number; step: number; labels: number[]; at: number }) {
  const width = 580;
  const x0 = 24;
  const x1 = width - 24;
  const y = 70;
  const x = (n: number): number => x0 + ((n - from) / (to - from)) * (x1 - x0);
  const ticks = [];
  for (let n = from; n <= to; n += step) ticks.push(n);
  return (
    <svg class="numberline" data-testid="numberline" viewBox={`0 0 ${width} 110`} width={width} height={110} role="img" aria-label={`a number line from ${from} to ${to}`}>
      <line x1={x0} y1={y} x2={x1} y2={y} stroke="#111" stroke-width="3" />
      {ticks.map((n) => (
        <line x1={x(n)} y1={y - 12} x2={x(n)} y2={y + 12} stroke="#111" stroke-width="2.5" />
      ))}
      {labels.map((n) => (
        <text x={x(n)} y={y + 34} text-anchor="middle" font-size="20" font-weight="700" fill="#111">
          {n}
        </text>
      ))}
      <path d={`M ${x(at)} ${y - 16} l -9 -16 h 6 v -22 h 6 v 22 h 6 Z`} fill="#d1495b" />
    </svg>
  );
}
