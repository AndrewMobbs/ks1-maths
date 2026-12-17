import { hourAngleOf, minuteAngleOf } from "../engine/grade.ts";

const C = 100;

function at(angleDeg: number, r: number): { x: number; y: number } {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return { x: Math.round((C + r * Math.cos(a)) * 100) / 100, y: Math.round((C + r * Math.sin(a)) * 100) / 100 };
}

/**
 * The clock face, as in the clockface game: white dial, numerals 1–12, sixty ticks, two
 * black hands at true angles (at quarter past 9 the hour hand is a quarter of the way to 10).
 */
export function ClockFace({
  hourAngle,
  minuteAngle,
  size,
  label,
  children,
  svgRef,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: {
  hourAngle: number;
  minuteAngle: number;
  size: number;
  label?: string;
  children?: preact.ComponentChildren;
  svgRef?: preact.Ref<SVGSVGElement>;
  onPointerDown?: (e: PointerEvent) => void;
  onPointerMove?: (e: PointerEvent) => void;
  onPointerUp?: (e: PointerEvent) => void;
}) {
  const ticks = [];
  for (let i = 0; i < 60; i++) {
    const hour = i % 5 === 0;
    const o = at(i * 6, 91);
    const n = at(i * 6, hour ? 84 : 88);
    ticks.push(<line x1={n.x} y1={n.y} x2={o.x} y2={o.y} stroke="#111" stroke-width={hour ? 2.4 : 0.8} stroke-linecap="round" />);
  }
  const numerals = [];
  for (let k = 1; k <= 12; k++) {
    const p = at(k * 30, 71);
    numerals.push(
      <text x={p.x} y={p.y} font-size="21" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="#111">
        {k}
      </text>,
    );
  }
  return (
    <svg
      ref={svgRef}
      class="clock"
      data-testid="clock"
      viewBox="0 0 200 200"
      width={size}
      height={size}
      role="img"
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <circle cx={C} cy={C} r="96" fill="#fff" stroke="#111" stroke-width="3" />
      {ticks}
      {numerals}
      {children}
      <line data-hand="hour" x1="100" y1="112" x2="100" y2="55" stroke="#111" stroke-width="7" stroke-linecap="round" transform={`rotate(${hourAngle} ${C} ${C})`} />
      <line data-hand="minute" x1="100" y1="116" x2="100" y2="30" stroke="#111" stroke-width="4.5" stroke-linecap="round" transform={`rotate(${minuteAngle} ${C} ${C})`} />
      <circle cx={C} cy={C} r="5.5" fill="#111" />
      <circle cx={C} cy={C} r="2" fill="#fff" />
    </svg>
  );
}

export function Clock({ h, m, size }: { h: number; m: number; size: number }) {
  return <ClockFace hourAngle={hourAngleOf(h, m)} minuteAngle={minuteAngleOf(m)} size={size} label={`${h}:${String(m).padStart(2, "0")}`} />;
}

/** Degrees clockwise from the twelve, for a pointer over the dial. */
export function pointerAngle(svg: SVGSVGElement, e: PointerEvent): { angle: number; radius: number } {
  const box = svg.getBoundingClientRect();
  const x = ((e.clientX - box.left) / box.width) * 200 - C;
  const y = ((e.clientY - box.top) / box.height) * 200 - C;
  const angle = ((Math.atan2(y, x) * 180) / Math.PI + 90 + 360) % 360;
  return { angle, radius: Math.hypot(x, y) };
}

export const snap = (angle: number, step: number): number => (Math.round(angle / step) * step) % 360;
