import { coinsText, sayTime, spoken } from "./topics/measures.ts";
import type { Question, Response } from "./types.ts";

/** Angular distance on a dial, 0–180. */
export function angleGap(a: number, b: number): number {
  const d = (((a - b) % 360) + 360) % 360;
  return Math.min(d, 360 - d);
}

export const minuteAngleOf = (m: number): number => m * 6;
export const hourAngleOf = (h: number, m: number): number => (h % 12) * 30 + m * 0.5;

/**
 * The only judge of an answer in the game. A response of the wrong kind is simply wrong.
 */
export function grade(q: Question, r: Response): boolean {
  switch (q.kind) {
    case "number":
      return r.kind === "number" && r.value === q.answer;
    case "choice":
      return r.kind === "choice" && r.value === q.answer;
    case "tally":
      return r.kind === "tally" && r.marks === q.need;
    case "shade":
      return r.kind === "shade" && new Set(r.parts.filter((p) => p >= 0 && p < q.parts)).size === q.need;
    case "boxes":
      return r.kind === "boxes" && q.cells.every((c, i) => c !== null || r.values[i] === q.full[i]);
    case "order": {
      if (r.kind !== "order") return false;
      const want = [...q.items].sort((a, b) => a - b);
      return r.values.length === want.length && want.every((v, i) => r.values[i] === v);
    }
    case "select": {
      if (r.kind !== "select") return false;
      const got = [...new Set(r.indices)].sort((a, b) => a - b);
      return got.length === q.answer.length && q.answer.every((v, i) => got[i] === v);
    }
    case "coins":
      return r.kind === "coins" && r.coins.length === q.count && r.coins.reduce((a, b) => a + b, 0) === q.target;
    case "clock-read": {
      if (r.kind !== "clock-read") return false;
      const want = spoken(q.h, q.m);
      return r.relation === want.relation && r.hour === want.hour;
    }
    case "clock-draw":
      // The minute hand must be on its mark. The hour hand must be in the right place too — at
      // half past it sits half-way to the next hour — but a child's drag is allowed up to half a
      // gap between numbers either side, so quarter past 9 drawn on the 9 is still right.
      return (
        r.kind === "clock-draw" &&
        angleGap(r.minuteAngle, minuteAngleOf(q.m)) < 3 &&
        angleGap(r.hourAngle, hourAngleOf(q.h, q.m)) < 15
      );
    case "graph-draw":
      return r.kind === "graph-draw" && q.counts.every((c, i) => r.counts[i] === c);
  }
}

function withUnit(n: number, unit?: string): string {
  if (!unit) return String(n);
  return unit === "p" ? `${n}p` : `${n} ${unit}`;
}

/** The right answer, written out for the review screen and the reveal after a miss. */
export function answerText(q: Question): string {
  switch (q.kind) {
    case "number":
      if (q.topic === "number-words") return String(q.answer);
      return q.before ? [q.before, q.answer, q.after].filter((x) => x !== undefined).join(" ") : withUnit(q.answer, q.after);
    case "choice":
      return q.before !== undefined ? `${q.before} ${q.answer} ${q.after ?? ""}`.trim() : q.answer;
    case "tally":
      return `${q.need} marks`;
    case "shade":
      return `${q.need} of the ${q.parts} parts shaded`;
    case "boxes":
      return q.full.join(", ");
    case "order":
      return [...q.items].sort((a, b) => a - b).join(", ");
    case "select":
      return q.answer.map((i) => q.items[i]).join(" and ");
    case "coins":
      return coinsText(q.example);
    case "clock-read":
    case "clock-draw":
      return sayTime(q.h, q.m);
    case "graph-draw":
      return q.categories.map((c, i) => `${c} ${q.counts[i]}`).join(", ");
  }
}

/** What the child gave, written the same way. */
export function responseText(q: Question, r: Response): string {
  switch (r.kind) {
    case "number":
      if (q.kind === "number" && q.topic === "number-words") return String(r.value);
      return q.kind === "number" && q.before
        ? [q.before, r.value, q.after].filter((x) => x !== undefined).join(" ")
        : withUnit(r.value, q.kind === "number" ? q.after : undefined);
    case "tally":
      return `${r.marks} marks`;
    case "choice":
      return q.kind === "choice" && q.before !== undefined ? `${q.before} ${r.value} ${q.after ?? ""}`.trim() : r.value;
    case "shade":
      return `${new Set(r.parts).size} of the ${q.kind === "shade" ? q.parts : "?"} parts shaded`;
    case "boxes":
      return r.values.map((v, i) => (q.kind === "boxes" && q.cells[i] !== null ? q.cells[i] : v)).join(", ");
    case "order":
      return r.values.join(", ");
    case "select":
      return q.kind === "select" ? r.indices.map((i) => q.items[i]).join(" and ") || "nothing" : "";
    case "coins":
      return r.coins.length ? coinsText(r.coins) : "no coins";
    case "clock-read":
      return r.relation === "o'clock" ? `${r.hour} o'clock` : `${r.relation} ${r.hour}`;
    case "clock-draw":
      return "the hands you drew";
    case "graph-draw":
      return q.kind === "graph-draw" ? q.categories.map((c, i) => `${c} ${r.counts[i] ?? 0}`).join(", ") : "";
  }
}
