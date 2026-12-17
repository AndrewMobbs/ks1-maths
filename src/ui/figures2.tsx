import type { Instrument, Scene, Shape2D, Shape3D } from "../engine/types.ts";

/**
 * Drawings for the shape, measures, data and position questions. Everything is SVG, black on
 * white with one light fill, like the clock face: the thing being read is never decorated.
 */

const INK = "#111";

/** Tally marks for `n`: four upright and the fifth across, then a gap. */
export function tallyMarks(n: number, x0: number, y0: number, h: number): preact.JSX.Element[] {
  const out: preact.JSX.Element[] = [];
  const gap = h * 0.24;
  const group = gap * 4 + h * 0.45;
  for (let i = 0; i < n; i++) {
    const g = Math.floor(i / 5);
    const k = i % 5;
    const gx = x0 + g * group;
    if (k < 4) out.push(<line x1={gx + k * gap} y1={y0} x2={gx + k * gap} y2={y0 + h} stroke={INK} stroke-width="3.5" stroke-linecap="round" />);
    else out.push(<line x1={gx - gap * 0.6} y1={y0 + h * 0.85} x2={gx + gap * 3.6} y2={y0 + h * 0.15} stroke={INK} stroke-width="3.5" stroke-linecap="round" />);
  }
  return out;
}

export const tallyWidth = (n: number, h: number): number => {
  const gap = h * 0.24;
  const group = gap * 4 + h * 0.45;
  return Math.ceil(n / 5) * group;
};

/** One tally on its own, or a chart: a row per category. */
export function TallyChart({ categories, icons, counts }: { categories: string[]; icons: string[]; counts: number[] }) {
  if (categories.length === 1 && categories[0] === "") {
    const h = 60;
    const w = Math.max(80, tallyWidth(counts[0]!, h) + 20);
    return (
      <svg class="tally" data-testid="tally" viewBox={`0 0 ${w} ${h + 20}`} width={w} height={h + 20} role="img" aria-label="a tally">
        {tallyMarks(counts[0]!, 16, 10, h)}
      </svg>
    );
  }
  return (
    <table class="tally-chart" data-testid="tally-chart">
      <thead>
        <tr>
          <th />
          <th>Tally</th>
        </tr>
      </thead>
      <tbody>
        {categories.map((c, i) => {
          const h = 30;
          const w = Math.max(60, tallyWidth(counts[i]!, h) + 16);
          return (
            <tr>
              <td class="tally-chart__name">
                <span class="tally-chart__icon">{icons[i]}</span> {c}
              </td>
              <td>
                <svg viewBox={`0 0 ${w} ${h + 8}`} width={w} height={h + 8} role="img" aria-label={`tally for ${c}`}>
                  {tallyMarks(counts[i]!, 10, 4, h)}
                </svg>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * The thing lying on the ruler, drawn from x = a to x = b exactly (its two ends are what the child
 * reads), centred on y. Each is drawn so that it is recognisable: a pencil has a sharpened point,
 * a paintbrush its bristles.
 */
function Thing({ thing, a, b, y }: { thing: string; a: number; b: number; y: number }) {
  const w = b - a;
  const line = { stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" as const, "stroke-linecap": "round" as const };
  switch (thing) {
    case "pencil": {
      // Rubber, metal band, painted body, sharpened wood, lead point.
      const tip = Math.min(30, w * 0.3);
      const rub = Math.min(12, w * 0.12);
      const h = 9;
      return (
        <g data-thing="pencil">
          <rect x={a} y={y - h} width={rub} height={h * 2} rx="3" fill="#f4a3b4" {...line} />
          <rect x={a + rub} y={y - h} width={6} height={h * 2} fill="#c9c9c9" {...line} />
          <rect x={a + rub + 6} y={y - h} width={w - tip - rub - 6} height={h * 2} fill="#f2c230" {...line} />
          <polygon points={`${b - tip},${y - h} ${b},${y} ${b - tip},${y + h}`} fill="#f3d6a8" {...line} />
          <polygon points={`${b - tip * 0.32},${y - h * 0.32} ${b},${y} ${b - tip * 0.32},${y + h * 0.32}`} fill="#444" stroke="#444" stroke-width="1" />
        </g>
      );
    }
    case "crayon": {
      // A wax stick with a paper wrapper, a short cone and a flat tip.
      const tip = Math.min(22, w * 0.25);
      const h = 11;
      const body = w - tip;
      return (
        <g data-thing="crayon">
          <rect x={a} y={y - h} width={body} height={h * 2} rx="3" fill="#d1495b" {...line} />
          <rect x={a + body * 0.15} y={y - h} width={body * 0.7} height={h * 2} fill="#f6f1e4" {...line} />
          <line x1={a + body * 0.25} y1={y - h} x2={a + body * 0.25} y2={y + h} stroke="#d1495b" stroke-width="3" />
          <line x1={a + body * 0.75} y1={y - h} x2={a + body * 0.75} y2={y + h} stroke="#d1495b" stroke-width="3" />
          <polygon points={`${a + body},${y - h} ${b},${y - 3} ${b},${y + 3} ${a + body},${y + h}`} fill="#d1495b" {...line} />
        </g>
      );
    }
    case "paintbrush": {
      // A wooden handle, tapering at its end, a metal ferrule, then a tuft of bristles with paint
      // on the tip.
      const bristles = Math.max(16, w * 0.24);
      const ferrule = Math.max(8, w * 0.12);
      const handle = w - bristles - ferrule;
      const f = a + handle;
      const t = f + ferrule;
      const lines = [-5, -2.5, 0, 2.5, 5].map((d) => <line x1={t + 2} y1={y + d * 1.4} x2={b - bristles * 0.25} y2={y + d * 0.5} stroke="#7a5524" stroke-width="1.2" />);
      return (
        <g data-thing="paintbrush">
          <path d={`M ${a} ${y - 3} Q ${a} ${y - 5} ${a + 4} ${y - 5} L ${f} ${y - 8} L ${f} ${y + 8} L ${a + 4} ${y + 5} Q ${a} ${y + 5} ${a} ${y + 3} Z`} fill="#b5651d" {...line} />
          <rect x={f} y={y - 9} width={ferrule} height={18} fill="#c9c9c9" {...line} />
          <path d={`M ${t} ${y - 8} C ${t + bristles * 0.5} ${y - 11} ${b - bristles * 0.2} ${y - 5} ${b} ${y} C ${b - bristles * 0.2} ${y + 5} ${t + bristles * 0.5} ${y + 11} ${t} ${y + 8} Z`} fill="#e3b86a" {...line} />
          {lines}
          <path d={`M ${b - bristles * 0.35} ${y - 6.5} C ${b - bristles * 0.15} ${y - 4.5} ${b - 2} ${y - 2} ${b} ${y} C ${b - 2} ${y + 2} ${b - bristles * 0.15} ${y + 4.5} ${b - bristles * 0.35} ${y + 6.5} Z`} fill="#2f6fd6" stroke={INK} stroke-width="1.5" />
        </g>
      );
    }
    case "key": {
      // A round bow with a hole, a shaft, and teeth at the far end.
      const r = Math.min(15, w * 0.22);
      const cx = a + r;
      const teeth = Math.min(24, (w - 2 * r) * 0.5);
      return (
        <g data-thing="key">
          <rect x={cx + r - 2} y={y - 4} width={b - cx - r + 2} height={8} fill="#e0b84a" {...line} />
          <path d={`M ${b - teeth} ${y + 4} L ${b - teeth} ${y + 13} L ${b - teeth * 0.66} ${y + 13} L ${b - teeth * 0.66} ${y + 8} L ${b - teeth * 0.33} ${y + 8} L ${b - teeth * 0.33} ${y + 14} L ${b} ${y + 14} L ${b} ${y + 4}`} fill="#e0b84a" {...line} />
          <circle cx={cx} cy={y} r={r} fill="#e0b84a" {...line} />
          <circle cx={cx - r * 0.25} cy={y} r={r * 0.38} fill="#fff" {...line} />
        </g>
      );
    }
    case "leaf": {
      // A stalk, then a pointed leaf with a middle vein.
      const stalk = Math.min(16, w * 0.18);
      const s = a + stalk;
      const h = Math.min(16, (w - stalk) * 0.3);
      return (
        <g data-thing="leaf">
          <line x1={a} y1={y + 2} x2={s + 4} y2={y} stroke="#5b3a1a" stroke-width="3" stroke-linecap="round" />
          <path d={`M ${s} ${y} C ${s + (b - s) * 0.25} ${y - h * 1.3} ${s + (b - s) * 0.7} ${y - h * 1.1} ${b} ${y} C ${s + (b - s) * 0.7} ${y + h * 1.1} ${s + (b - s) * 0.25} ${y + h * 1.3} ${s} ${y} Z`} fill="#5cae4f" {...line} />
          <line x1={s} y1={y} x2={b - 4} y2={y} stroke="#2f6b28" stroke-width="1.8" />
          {[0.3, 0.5, 0.7].map((k) => (
            <g stroke="#2f6b28" stroke-width="1.4">
              <line x1={s + (b - s) * k} y1={y} x2={s + (b - s) * (k + 0.1)} y2={y - h * 0.6} />
              <line x1={s + (b - s) * k} y1={y} x2={s + (b - s) * (k + 0.1)} y2={y + h * 0.6} />
            </g>
          ))}
        </g>
      );
    }
    default: {
      // A ribbon: a strip with a gentle wave and a V cut into each end.
      const h = 9;
      const v = Math.min(9, w * 0.12);
      const mid = (a + b) / 2;
      return (
        <g data-thing="ribbon">
          <path d={`M ${a} ${y - h} Q ${mid} ${y - h - 7} ${b} ${y - h} L ${b - v} ${y} L ${b} ${y + h} Q ${mid} ${y + h - 7} ${a} ${y + h} L ${a + v} ${y} Z`} fill="#9b5de5" {...line} />
        </g>
      );
    }
  }
}

/** A centimetre ruler with something lying along it. */
export function Ruler({ length, from, to, thing }: { length: number; from: number; to: number; thing: string }) {
  const width = 600;
  const x0 = 20;
  const cm = (width - 76) / length;
  const x = (n: number): number => x0 + n * cm;
  const ticks = [];
  for (let i = 0; i <= length * 2; i++) {
    const whole = i % 2 === 0;
    ticks.push(<line x1={x(i / 2)} y1={90} x2={x(i / 2)} y2={90 + (whole ? 20 : 11)} stroke={INK} stroke-width={whole ? 2 : 1.2} />);
    if (whole)
      ticks.push(
        <text x={x(i / 2)} y={128} text-anchor="middle" font-size="16" font-weight="700" fill={INK}>
          {i / 2}
        </text>,
      );
  }
  return (
    <svg class="ruler" data-testid="ruler" viewBox={`0 0 ${width} 150`} width={width} height={150} role="img" aria-label="a ruler">
      <Thing thing={thing} a={x(from)} b={x(to)} y={59} />
      <line x1={x(from)} y1={36} x2={x(from)} y2={90} stroke="#999" stroke-dasharray="3 3" />
      <line x1={x(to)} y1={36} x2={x(to)} y2={90} stroke="#999" stroke-dasharray="3 3" />
      <rect x={x0 - 12} y={88} width={width - 16} height={52} rx="6" fill="#fff6d6" stroke={INK} stroke-width="2" />
      {ticks}
      <text x={width - 14} y={128} text-anchor="end" font-size="16" font-weight="700" fill="#555">
        cm
      </text>
    </svg>
  );
}

/** A measuring jug, a thermometer, or the dial of a weighing scale. */
export function Gauge({ instrument, max, step, labelEvery, value, unit }: { instrument: Instrument; max: number; step: number; labelEvery: number; value: number; unit: string }) {
  const marks: number[] = [];
  for (let v = 0; v <= max; v += step) marks.push(v);
  const label = (v: number): boolean => v % labelEvery === 0;

  if (instrument === "scales") {
    const c = 150;
    const r = 120;
    const angle = (v: number): number => ((v / max) * 300 - 150) * (Math.PI / 180);
    const at = (v: number, rr: number) => ({ x: c + rr * Math.sin(angle(v)), y: c - rr * Math.cos(angle(v)) });
    const tip = at(value, r - 22);
    return (
      <svg class="gauge" data-testid="gauge" viewBox="0 0 300 300" width={300} height={300} role="img" aria-label={`weighing scales in ${unit}`}>
        <circle cx={c} cy={c} r={r + 14} fill="#fff" stroke={INK} stroke-width="4" />
        {marks.map((v) => {
          const a = at(v, r);
          const b = at(v, r - (label(v) ? 16 : 9));
          return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={INK} stroke-width={label(v) ? 3 : 1.5} />;
        })}
        {marks.filter(label).map((v) => {
          const p = at(v, r - 34);
          return (
            <text x={p.x} y={p.y} text-anchor="middle" dominant-baseline="central" font-size={max >= 1000 ? 14 : 17} font-weight="700" fill={INK}>
              {v}
            </text>
          );
        })}
        <text x={c} y={c + 52} text-anchor="middle" font-size="20" font-weight="700" fill="#555">
          {unit}
        </text>
        <line x1={c} y1={c} x2={tip.x} y2={tip.y} stroke="#d1495b" stroke-width="5" stroke-linecap="round" />
        <circle cx={c} cy={c} r="8" fill={INK} />
      </svg>
    );
  }

  // Jug and thermometer share an upright scale on the left.
  const top = 40;
  const bottom = 290;
  const y = (v: number): number => bottom - (v / max) * (bottom - top);
  const scale = marks.map((v) => (
    <g>
      <line x1={70} y1={y(v)} x2={label(v) ? 92 : 84} y2={y(v)} stroke={INK} stroke-width={label(v) ? 2.5 : 1.5} />
      {label(v) && (
        <text x={62} y={y(v)} text-anchor="end" dominant-baseline="central" font-size="16" font-weight="700" fill={INK}>
          {v}
        </text>
      )}
    </g>
  ));
  if (instrument === "thermometer") {
    return (
      <svg class="gauge" data-testid="gauge" viewBox="0 0 200 340" width={170} height={290} role="img" aria-label="a thermometer">
        <rect x={96} y={top - 16} width={28} height={bottom - top + 30} rx="14" fill="#fff" stroke={INK} stroke-width="3" />
        <circle cx={110} cy={bottom + 24} r={22} fill="#d1495b" stroke={INK} stroke-width="3" />
        <rect x={103} y={y(value)} width={14} height={bottom + 10 - y(value)} fill="#d1495b" />
        {scale}
        <text x={150} y={top} font-size="18" font-weight="700" fill="#555">
          {unit}
        </text>
      </svg>
    );
  }
  return (
    <svg class="gauge" data-testid="gauge" viewBox="0 0 260 320" width={230} height={283} role="img" aria-label={`a measuring jug in ${unit}`}>
      <path d={`M 96 ${top - 20} L 96 ${bottom} Q 96 ${bottom + 12} 108 ${bottom + 12} L 212 ${bottom + 12} Q 224 ${bottom + 12} 224 ${bottom} L 224 ${top - 20}`} fill="#fff" stroke={INK} stroke-width="3.5" />
      <rect x={98} y={y(value)} width={124} height={bottom + 10 - y(value)} fill="#8ec5f0" />
      <line x1={98} y1={y(value)} x2={222} y2={y(value)} stroke="#2f6fd6" stroke-width="3" />
      <path d={`M 224 ${top + 10} q 26 0 26 40 q 0 40 -26 40`} fill="none" stroke={INK} stroke-width="3.5" />
      {scale.map((s) => s)}
      {marks.map((v) => (
        <line x1={98} y1={y(v)} x2={label(v) ? 120 : 110} y2={y(v)} stroke={INK} stroke-width={label(v) ? 2 : 1.2} />
      ))}
      <text x={160} y={top} text-anchor="middle" font-size="18" font-weight="700" fill="#555">
        {unit}
      </text>
    </svg>
  );
}

const poly = (pts: [number, number][]): string => pts.map((p) => p.join(",")).join(" ");
const regular = (n: number, r: number, offset = 0): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2 + offset;
    return [100 + r * Math.cos(a), 104 + r * Math.sin(a)];
  });

const FLAT: Record<Shape2D, [number, number][] | null> = {
  circle: null,
  triangle: regular(3, 82),
  square: [[35, 35], [165, 35], [165, 165], [35, 165]],
  rectangle: [[15, 55], [185, 55], [185, 150], [15, 150]],
  pentagon: regular(5, 80),
  hexagon: regular(6, 80),
  octagon: regular(8, 80, Math.PI / 8),
  "right-triangle": [[40, 170], [170, 170], [40, 40]],
  parallelogram: [[60, 50], [185, 50], [140, 160], [15, 160]],
  "l-shape": [[40, 25], [95, 25], [95, 120], [170, 120], [170, 175], [40, 175]],
  kite: [[100, 15], [160, 80], [100, 185], [40, 80]],
};

/** A flat shape, drawn from above, with a dashed upright line if asked. */
export function Shape2DView({ shape, line }: { shape: Shape2D; line?: boolean }) {
  const pts = FLAT[shape];
  return (
    <svg class="shape" data-testid="shape2d" viewBox="0 0 200 200" width={220} height={220} role="img" aria-label="a flat shape">
      {pts ? <polygon points={poly(pts)} fill="#cfe0fb" stroke={INK} stroke-width="4" stroke-linejoin="round" /> : <circle cx="100" cy="100" r="82" fill="#cfe0fb" stroke={INK} stroke-width="4" />}
      {line && <line x1="100" y1="4" x2="100" y2="196" stroke="#d1495b" stroke-width="3.5" stroke-dasharray="9 7" />}
    </svg>
  );
}

/** A solid shape. Edges at the back are dashed, so they can be counted. */
export function Shape3DView({ shape }: { shape: Shape3D }) {
  const solid = { fill: "#cfe0fb", stroke: INK, "stroke-width": 3.5, "stroke-linejoin": "round" as const };
  const hidden = { stroke: INK, "stroke-width": 2, "stroke-dasharray": "7 6", fill: "none" };
  const edge = { stroke: INK, "stroke-width": 3.5, fill: "none", "stroke-linecap": "round" as const };
  const L = (a: [number, number], b: [number, number], s: object) => <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} {...s} />;
  let body: preact.JSX.Element;
  switch (shape) {
    case "cube":
    case "cuboid": {
      const [w, h, dx, dy] = shape === "cube" ? [100, 100, 45, -40] : [140, 80, 40, -35];
      const x0 = 25;
      const y0 = 175;
      const F: [number, number][] = [[x0, y0], [x0 + w, y0], [x0 + w, y0 - h], [x0, y0 - h]];
      const B = F.map(([x, y]) => [x + dx, y + dy] as [number, number]);
      body = (
        <g>
          <polygon points={poly([F[3]!, F[2]!, B[2]!, B[3]!])} {...solid} fill="#e3edfc" />
          <polygon points={poly([F[1]!, B[1]!, B[2]!, F[2]!])} {...solid} fill="#b5cdf5" />
          <polygon points={poly(F)} {...solid} />
          {L(B[0]!, B[1]!, hidden)}
          {L(B[0]!, B[3]!, hidden)}
          {L(B[0]!, F[0]!, hidden)}
        </g>
      );
      break;
    }
    case "pyramid": {
      const FL: [number, number] = [30, 170];
      const FR: [number, number] = [140, 170];
      const BR: [number, number] = [185, 135];
      const BL: [number, number] = [75, 135];
      const A: [number, number] = [108, 25];
      body = (
        <g>
          <polygon points={poly([FL, FR, A])} {...solid} />
          <polygon points={poly([FR, BR, A])} {...solid} fill="#b5cdf5" />
          {L(BL, FL, hidden)}
          {L(BL, BR, hidden)}
          {L(BL, A, hidden)}
        </g>
      );
      break;
    }
    case "prism": {
      const F: [number, number][] = [[20, 170], [100, 170], [60, 95]];
      const B = F.map(([x, y]) => [x + 80, y - 35] as [number, number]);
      body = (
        <g>
          <polygon points={poly([F[2]!, F[1]!, B[1]!, B[2]!])} {...solid} fill="#b5cdf5" />
          <polygon points={poly(F)} {...solid} />
          {L(F[2]!, B[2]!, edge)}
          {L(B[0]!, F[0]!, hidden)}
          {L(B[0]!, B[1]!, hidden)}
          {L(B[0]!, B[2]!, hidden)}
        </g>
      );
      break;
    }
    case "cylinder":
      body = (
        <g>
          <path d="M 45 50 L 45 160 A 55 18 0 0 0 155 160 L 155 50" {...solid} />
          <ellipse cx="100" cy="50" rx="55" ry="18" {...solid} fill="#e3edfc" />
          <path d="M 45 160 A 55 18 0 0 1 155 160" {...hidden} />
        </g>
      );
      break;
    case "cone":
      body = (
        <g>
          <path d="M 100 25 L 40 160 A 60 20 0 0 0 160 160 Z" {...solid} />
          <path d="M 40 160 A 60 20 0 0 1 160 160" {...hidden} />
        </g>
      );
      break;
    case "sphere":
      body = (
        <g>
          <circle cx="100" cy="100" r="75" {...solid} />
          <path d="M 25 100 A 75 22 0 0 0 175 100" {...edge} stroke-width="2" />
          <path d="M 25 100 A 75 22 0 0 1 175 100" {...hidden} />
        </g>
      );
      break;
  }
  return (
    <svg class="shape" data-testid="shape3d" viewBox="0 0 210 200" width={230} height={220} role="img" aria-label="a solid shape">
      {body}
    </svg>
  );
}

/** A big arrow, pointing up, right, down or left. */
export function Arrow({ dir }: { dir: number }) {
  return (
    <svg class="arrow" data-testid="arrow" viewBox="0 0 160 160" width={160} height={160} role="img" aria-label="an arrow">
      <circle cx="80" cy="80" r="76" fill="#fff6d6" stroke="#ccc" stroke-width="2" />
      <path d="M 80 14 L 120 64 L 94 64 L 94 140 L 66 140 L 66 64 L 40 64 Z" fill="#2f6fd6" stroke={INK} stroke-width="3" stroke-linejoin="round" transform={`rotate(${dir} 80 80)`} />
    </svg>
  );
}

/** Pictures in a grid. */
export function PictureGrid({ cols, cells }: { cols: number; cells: string[] }) {
  return (
    <div class="picture-grid" data-testid="picture-grid" style={{ gridTemplateColumns: `repeat(${cols}, 78px)` }}>
      {cells.map((c) => (
        <span class="picture-grid__cell">{c}</span>
      ))}
    </div>
  );
}

/** A repeating pattern, and a box for what comes next. */
export function Pattern({ items }: { items: string[] }) {
  return (
    <div class="pattern" data-testid="pattern">
      {items.map((c) => (
        <span class="pattern__item">{c}</span>
      ))}
      <span class="pattern__item pattern__next">?</span>
    </div>
  );
}

/**
 * The picture of a story: one of each thing it is about, a price tag where the question gives the
 * price, and colour swatches for "red, yellow and blue …". Decoration only — nothing in it is to be
 * counted, so it is hidden from screen readers and the question reads the same without it.
 */
export function SceneView({ scene }: { scene: Scene }) {
  return (
    <div class="scene" data-testid="scene" aria-hidden="true">
      {scene.items.map((item) => (
        <span class="scene__item" data-testid="scene-item">
          <span class="scene__icon">{item.icon}</span>
          {item.tag && (
            <span class="scene__tag" data-testid="scene-tag">
              {item.tag}
            </span>
          )}
          {item.colours && (
            <span class="scene__colours">
              {item.colours.map((c) => (
                <span class="scene__swatch" style={{ background: c }} />
              ))}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
