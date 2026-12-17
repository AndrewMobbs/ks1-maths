import { hourAngleOf, minuteAngleOf } from "./grade.ts";
import { spoken } from "./topics/measures.ts";
import type { Question, Response } from "./types.ts";

/**
 * A right response to any question. The game never uses it — it is for the tests and the
 * smoke pass, which have to answer correctly on purpose.
 */
export function solve(q: Question): Response {
  switch (q.kind) {
    case "number":
      return { kind: "number", value: q.answer };
    case "choice":
      return { kind: "choice", value: q.answer };
    case "tally":
      return { kind: "tally", marks: q.need };
    case "shade":
      return { kind: "shade", parts: Array.from({ length: q.need }, (_, i) => i) };
    case "boxes":
      return { kind: "boxes", values: q.full };
    case "order":
      return { kind: "order", values: [...q.items].sort((a, b) => a - b) };
    case "select":
      return { kind: "select", indices: q.answer };
    case "coins":
      return { kind: "coins", coins: q.example };
    case "clock-read":
      return { kind: "clock-read", ...spoken(q.h, q.m) };
    case "clock-draw":
      return { kind: "clock-draw", hourAngle: hourAngleOf(q.h, q.m), minuteAngle: minuteAngleOf(q.m) };
    case "graph-draw":
      return { kind: "graph-draw", counts: q.counts };
  }
}
