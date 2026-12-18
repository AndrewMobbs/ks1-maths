// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildRound, TOPICS } from "../../src/engine/paper.ts";
import { rngFromSeed } from "../../src/engine/rng.ts";
import type { Mode, Question } from "../../src/engine/types.ts";
import { App } from "../../src/ui/app.tsx";
import { HOLD_DELAY_MS, HOLD_REPEAT_MS } from "../../src/ui/answers.tsx";
import { FIREWORKS_MS } from "../../src/ui/fireworks.tsx";
import { BEAT_RIGHT_MS } from "../../src/ui/play.tsx";
import { PROGRESS_KEY } from "../../src/ui/progress-store.ts";

const SEED = 7;

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const $ = (root: Element, sel: string): HTMLElement => {
  const el = root.querySelector<HTMLElement>(sel);
  if (!el) throw new Error(`no ${sel}`);
  return el;
};
const click = (root: Element, sel: string): void => {
  act(() => {
    fireEvent.click($(root, sel));
  });
};
const type = (root: Element, digits: string): void => {
  for (const d of digits) click(root, `.pad__key[data-key="${d}"]`);
};

function start(level: "buffalo" | "capybara" | "baboon", mode: Mode): { container: Element; questions: Question[] } {
  const { container } = render(<App seed={SEED} />);
  click(container, `[data-testid="level"][data-level="${level}"]`);
  click(container, `[data-testid="mode"][data-mode="${mode.kind === "exam" ? "exam" : mode.topic}"]`);
  return { container, questions: buildRound(mode, level, rngFromSeed(SEED)) };
}

describe("splash", () => {
  it("offers three animals, the practice paper and every topic", () => {
    const { container } = render(<App seed={SEED} />);
    expect(container.querySelectorAll('[data-testid="level"]')).toHaveLength(3);
    expect(container.querySelectorAll('[data-testid="mode"]')).toHaveLength(TOPICS.length + 1);
    expect(container.querySelector('[data-level="capybara"]')!.getAttribute("aria-checked")).toBe("true");
  });

  it("remembers the animal chosen", () => {
    const { container } = render(<App seed={SEED} />);
    click(container, '[data-level="baboon"]');
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!).level).toBe("baboon");
  });
});

describe("a round of sums", () => {
  const mode: Mode = { kind: "topic", topic: "arithmetic" };

  it("asks the seeded questions one at a time, and a right answer moves on after the beat", () => {
    const { container, questions } = start("baboon", mode);
    const q = questions[0]!;
    if (q.kind !== "number") throw new Error("kind");
    expect($(container, '[data-testid="count"]').textContent).toBe("1 of 12");
    expect(($(container, '[data-testid="check"]') as HTMLButtonElement).disabled).toBe(true);
    type(container, String(q.answer));
    click(container, '[data-testid="check"]');
    expect($(container, '[data-testid="check"]').textContent).toBe("Well done!");
    expect(container.querySelector('[data-testid="reveal"]')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(BEAT_RIGHT_MS);
    });
    expect($(container, '[data-testid="count"]').textContent).toBe("2 of 12");
  });

  it("a wrong answer shows the right one and waits for Next", () => {
    const { container, questions } = start("baboon", mode);
    const q = questions[0]!;
    if (q.kind !== "number") throw new Error("kind");
    type(container, String(q.answer + 1));
    click(container, '[data-testid="check"]');
    expect($(container, '[data-testid="reveal-answer"]').textContent).toContain(String(q.answer));
    act(() => {
      vi.advanceTimersByTime(BEAT_RIGHT_MS * 3);
    });
    expect($(container, '[data-testid="count"]').textContent).toBe("1 of 12");
    click(container, '[data-testid="next"]');
    expect($(container, '[data-testid="count"]').textContent).toBe("2 of 12");
  });

  it("the rub-out key takes back a digit", () => {
    const { container } = start("baboon", mode);
    type(container, "12");
    click(container, '.pad__key[data-key="back"]');
    expect($(container, '[data-testid="box"]').textContent).toBe("1");
  });

  it("the keyboard works too", () => {
    const { container } = start("baboon", mode);
    act(() => {
      fireEvent.keyDown(window, { key: "4" });
      fireEvent.keyDown(window, { key: "2" });
    });
    expect($(container, '[data-testid="box"]').textContent).toBe("42");
  });

  it("ends with the score, the misses, and records the best", () => {
    const { container, questions } = start("capybara", mode);
    questions.forEach((q, i) => {
      if (q.kind !== "number") throw new Error("kind");
      type(container, String(i === 0 ? q.answer + 1 : q.answer));
      click(container, '[data-testid="check"]');
      if (i === 0) click(container, '[data-testid="next"]');
      else
        act(() => {
          vi.advanceTimersByTime(BEAT_RIGHT_MS);
        });
    });
    expect($(container, '[data-testid="score"]').textContent).toBe("9 out of 10");
    expect(container.querySelectorAll('[data-testid="miss-row"]')).toHaveLength(1);
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY)!);
    expect(saved.scores.capybara.arithmetic).toEqual({ best: 9, of: 10, plays: 1 });
    click(container, '[data-testid="home"]');
    const tile = $(container, '[data-mode="arithmetic"]');
    expect(tile.dataset.state).toBe("tried");
    expect(tile.classList.contains("mode--tried")).toBe(true);
    expect($(tile, '[data-testid="best"]').textContent).toBe("9/10");
  });

  it("full marks: fireworks and Well Done! after the last answer, then the results", () => {
    const { container, questions } = start("buffalo", mode);
    questions.forEach((q, i) => {
      if (q.kind !== "number") throw new Error("kind");
      type(container, String(q.answer));
      click(container, '[data-testid="check"]');
      if (i < questions.length - 1) {
        expect(container.querySelector('[data-testid="fireworks"]')).toBeNull();
        act(() => {
          vi.advanceTimersByTime(BEAT_RIGHT_MS);
        });
      }
    });
    expect($(container, '[data-testid="fireworks"] .fireworks__words').textContent).toBe("Well\u00a0Done!");
    // The animal, delighted, beside the words — and only there: the one beside the question
    // has gone, so no id is in the page twice and the grin is clipped by its own mouth.
    const party = $(container, '[data-testid="fireworks"] [data-testid="avatar"]');
    expect(party.dataset.animal).toBe("buffalo");
    expect(container.querySelectorAll('[data-testid="avatar"]')).toHaveLength(1);
    const ids = [...container.querySelectorAll("[id]")].map((el) => el.id);
    expect(new Set(ids).size, "every id in the page is its own").toBe(ids.length);
    const clip = party.querySelector("[clip-path*='grin-clip']")!.getAttribute("clip-path")!;
    expect(party.querySelector(`[id="${/url\(#(.+)\)/.exec(clip)![1]}"]`), "the grin is clipped by its own mouth").not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(BEAT_RIGHT_MS);
    });
    expect(container.querySelector('[data-testid="score"]')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(FIREWORKS_MS - BEAT_RIGHT_MS);
    });
    expect(container.querySelector('[data-testid="fireworks"]')).toBeNull();
    expect($(container, '[data-testid="score"]').textContent).toBe(`${questions.length} out of ${questions.length}`);
  });

  it("no fireworks when one was missed, even with the last one right", () => {
    const { container, questions } = start("buffalo", mode);
    questions.forEach((q, i) => {
      if (q.kind !== "number") throw new Error("kind");
      type(container, String(i === 0 ? q.answer + 1 : q.answer));
      click(container, '[data-testid="check"]');
      if (i === 0) click(container, '[data-testid="next"]');
      else {
        expect(container.querySelector('[data-testid="fireworks"]')).toBeNull();
        act(() => {
          vi.advanceTimersByTime(BEAT_RIGHT_MS);
        });
      }
    });
    expect(container.querySelector('[data-testid="score"]')).not.toBeNull();
  });

  it("Stop goes back to the splash", () => {
    const { container } = start("buffalo", mode);
    click(container, '[data-testid="exit"]');
    expect(container.querySelector('[data-testid="level"]')).not.toBeNull();
  });
});

describe("progress on the splash", () => {
  const seed = (scores: object) => localStorage.setItem(PROGRESS_KEY, JSON.stringify({ level: "capybara", scores }));

  it("untried tiles are plain, tried ones orange with the best, perfect ones green with a sparkle", () => {
    seed({ capybara: { money: { best: 7, of: 12, plays: 2 }, clocks: { best: 12, of: 12, plays: 3 }, exam: { best: 20, of: 20, plays: 1 } } });
    const { container } = render(<App seed={SEED} />);
    const tile = (m: string) => $(container, `[data-mode="${m}"]`);
    expect(tile("shapes").dataset.state).toBe("new");
    expect($(tile("shapes"), '[data-testid="best"]').textContent).toBe("");
    expect(tile("money").dataset.state).toBe("tried");
    expect($(tile("money"), '[data-testid="best"]').textContent).toBe("7/12");
    expect(tile("clocks").dataset.state).toBe("won");
    expect($(tile("clocks"), '[data-testid="best"]').textContent).toBe("✨ 12/12");
    expect(tile("exam").dataset.state).toBe("won");
  });

  it("shows the chosen animal's progress only", () => {
    seed({ capybara: { money: { best: 12, of: 12, plays: 1 } } });
    const { container } = render(<App seed={SEED} />);
    click(container, '[data-level="baboon"]');
    expect($(container, '[data-mode="money"]').dataset.state).toBe("new");
    click(container, '[data-level="capybara"]');
    expect($(container, '[data-mode="money"]').dataset.state).toBe("won");
  });

  it("a worse round never lowers the best", () => {
    seed({ capybara: { arithmetic: { best: 10, of: 10, plays: 1 } } });
    const { container, questions } = start("capybara", { kind: "topic", topic: "arithmetic" });
    for (const q of questions) {
      if (q.kind !== "number") throw new Error();
      type(container, String(q.answer + 1));
      click(container, '[data-testid="check"]');
      click(container, '[data-testid="next"]');
    }
    click(container, '[data-testid="home"]');
    expect($(container, '[data-mode="arithmetic"]').dataset.state).toBe("won");
  });
});

describe("round lengths", () => {
  it.each([["buffalo", 8], ["capybara", 10], ["baboon", 12]] as const)("%s plays %i of one kind", (level, n) => {
    const { container } = start(level, { kind: "topic", topic: "money" });
    expect($(container, '[data-testid="count"]').textContent).toBe(`1 of ${n}`);
    expect(container.querySelectorAll(".dot")).toHaveLength(n);
  });

  it("a best kept from the old twelve-question rounds starts afresh", () => {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ level: "capybara", scores: { capybara: { arithmetic: { best: 11, of: 12, plays: 4 } } } }));
    const { container, questions } = start("capybara", { kind: "topic", topic: "arithmetic" });
    for (const q of questions) {
      if (q.kind !== "number") throw new Error();
      type(container, String(q.answer));
      click(container, '[data-testid="check"]');
      act(() => {
        vi.advanceTimersByTime(q === questions.at(-1) ? FIREWORKS_MS : BEAT_RIGHT_MS);
      });
    }
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!).scores.capybara.arithmetic).toEqual({ best: 10, of: 10, plays: 5 });
  });
});

describe("the practice paper", () => {
  it("is twenty questions", () => {
    const { container } = start("baboon", { kind: "exam" });
    expect($(container, '[data-testid="count"]').textContent).toBe("1 of 20");
    expect(container.querySelectorAll(".dot")).toHaveLength(20);
  });
});

/** Find a seed whose first question in this topic is of the given kind. */
function first(topic: Mode & { kind: "topic" }, level: "buffalo" | "capybara" | "baboon", kind: Question["kind"]) {
  for (let seed = 0; seed < 500; seed++) {
    const q = buildRound(topic, level, rngFromSeed(seed))[0]!;
    if (q.kind === kind) {
      const { container } = render(<App seed={seed} />);
      click(container, `[data-level="${level}"]`);
      click(container, `[data-mode="${topic.topic}"]`);
      return { container, q };
    }
  }
  throw new Error(`no ${kind}`);
}

const checkable = (c: Element): boolean => !($(c, '[data-testid="check"]') as HTMLButtonElement).disabled;

describe("widgets", () => {
  it("order: tap the numbers in order; rub one out and type it back", () => {
    const { container, q } = first({ kind: "topic", topic: "ordering" }, "baboon", "order");
    if (q.kind !== "order") throw new Error();
    const sorted = [...q.items].sort((a, b) => a - b);
    for (const v of sorted) click(container, `[data-testid="chip"][data-value="${v}"]`);
    expect(checkable(container)).toBe(true);
    click(container, '[data-testid="slot"][data-index="0"]');
    for (let i = 0; i < 3; i++) click(container, '.pad__key[data-key="back"]');
    expect(checkable(container)).toBe(false);
    type(container, String(sorted[0]));
    click(container, '[data-testid="check"]');
    expect(container.querySelector('[data-testid="reveal"]')).toBeNull();
  });

  it("order: a box can be tapped and typed into, as on a printed paper", () => {
    const { container, q } = first({ kind: "topic", topic: "ordering" }, "baboon", "order");
    if (q.kind !== "order") throw new Error();
    const sorted = [...q.items].sort((a, b) => a - b);
    sorted.forEach((v, i) => {
      click(container, `[data-testid="slot"][data-index="${i}"]`);
      type(container, String(v));
    });
    expect([...container.querySelectorAll('[data-testid="slot"]')].map((b) => b.textContent)).toEqual(sorted.map(String));
    click(container, '[data-testid="check"]');
    expect(container.querySelector('[data-testid="reveal"]')).toBeNull();
  });

  it("number bonds: only two numbers can be circled", () => {
    const { container, q } = first({ kind: "topic", topic: "number-bonds" }, "baboon", "select");
    if (q.kind !== "select") throw new Error();
    const rings = container.querySelectorAll<HTMLElement>('[data-testid="ring"]');
    act(() => {
      fireEvent.click(rings[0]!);
      fireEvent.click(rings[1]!);
      fireEvent.click(rings[2]!);
    });
    expect(container.querySelectorAll(".ring--on")).toHaveLength(2);
  });

  it("money: the purse holds as many coins as asked for, and a coin can be put back", () => {
    const { container, q } = first({ kind: "topic", topic: "money" }, "baboon", "coins");
    if (q.kind !== "coins") throw new Error();
    for (let i = 0; i < q.count + 2; i++) click(container, '[data-testid="coin"][data-value="1"]');
    expect(container.querySelectorAll('[data-testid="purse-coin"]')).toHaveLength(q.count);
    expect(checkable(container)).toBe(true);
    click(container, '[data-testid="purse-coin"]');
    expect(checkable(container)).toBe(false);
  });

  it("clock reading: pick the words, type the hour", () => {
    const { container, q } = first({ kind: "topic", topic: "clocks" }, "baboon", "clock-read");
    if (q.kind !== "clock-read") throw new Error();
    expect(container.querySelectorAll('[data-testid="relation"]')).toHaveLength(4);
    click(container, '[data-testid="relation"][data-value="half past"]');
    expect(checkable(container)).toBe(false);
    type(container, "7");
    expect(checkable(container)).toBe(true);
  });

  it("clock drawing: the buttons turn the hands", () => {
    const { container } = first({ kind: "topic", topic: "clocks" }, "baboon", "clock-draw");
    expect(checkable(container)).toBe(false);
    click(container, '[data-testid="minute-on"]');
    click(container, '[data-testid="minute-on"]');
    click(container, '[data-testid="minute-on"]');
    expect($(container, '[data-hand="minute"]').getAttribute("transform")).toBe("rotate(90 100 100)");
    expect(checkable(container)).toBe(true);
  });

  it("clock drawing: quarter past can be drawn exactly with the buttons", () => {
    // Capybara's "Draw the hands to show quarter past 8": the short hand a quarter of the way to 9.
    for (let seed = 0; seed < 500; seed++) {
      const q = buildRound({ kind: "topic", topic: "clocks" }, "capybara", rngFromSeed(seed))[0]!;
      if (q.kind !== "clock-draw" || q.m !== 15) continue;
      const { container } = render(<App seed={seed} />);
      click(container, '[data-level="capybara"]');
      click(container, '[data-mode="clocks"]');
      for (let i = 0; i < 3; i++) click(container, '[data-testid="minute-on"]');
      const steps = ((q.h % 12) * 30 + 7.5) / 7.5;
      for (let i = 0; i < steps; i++) click(container, '[data-testid="hour-on"]');
      expect($(container, '[data-hand="hour"]').getAttribute("transform")).toBe(`rotate(${(q.h % 12) * 30 + 7.5} 100 100)`);
      click(container, '[data-testid="check"]');
      expect(container.querySelector('[data-testid="reveal"]')).toBeNull();
      return;
    }
    throw new Error("no quarter-past drawing in 500 seeds");
  });

  it("clock drawing: holding a button keeps the hand turning; the click after a press is not a second step", () => {
    const { container } = first({ kind: "topic", topic: "clocks" }, "baboon", "clock-draw");
    const hour = () => $(container, '[data-hand="hour"]').getAttribute("transform");
    const on = $(container, '[data-testid="hour-on"]');
    // A tap: press, release, click — one step.
    act(() => {
      fireEvent.pointerDown(on, { button: 0 });
      fireEvent.pointerUp(on, { button: 0 });
      fireEvent.click(on);
    });
    expect(hour()).toBe("rotate(7.5 100 100)");
    // Held: one step at once, then one every HOLD_REPEAT_MS after HOLD_DELAY_MS.
    act(() => {
      fireEvent.pointerDown(on, { button: 0 });
    });
    act(() => {
      vi.advanceTimersByTime(HOLD_DELAY_MS + 3 * HOLD_REPEAT_MS);
    });
    act(() => {
      fireEvent.pointerUp(on, { button: 0 });
      fireEvent.click(on);
    });
    expect(hour()).toBe(`rotate(${7.5 * (1 + 1 + 4)} 100 100)`);
    // Let go: it stops.
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(hour()).toBe("rotate(45 100 100)");
  });

  it("block graph: tapping a block sets the column, tapping the top again lowers it", () => {
    const { container } = first({ kind: "topic", topic: "graphs" }, "baboon", "graph-draw");
    click(container, '[data-testid="graph-cell"][data-column="0"][data-row="3"]');
    const blue = () => [...container.querySelectorAll('[data-testid="graph-cell"][data-column="0"] rect')].filter((r) => r.getAttribute("fill") === "#2f6fd6").length;
    expect(blue()).toBe(3);
    click(container, '[data-testid="graph-cell"][data-column="0"][data-row="3"]');
    expect(blue()).toBe(2);
  });

  it("tally: add marks one at a time, the fifth goes across, and one can be rubbed out", () => {
    const { container, q } = first({ kind: "topic", topic: "tallies" }, "baboon", "tally");
    if (q.kind !== "tally") throw new Error();
    expect(checkable(container)).toBe(false);
    for (let i = 0; i < 6; i++) click(container, '[data-testid="tally-add"]');
    expect($(container, '[data-testid="tally-made"]').querySelectorAll("line")).toHaveLength(6);
    click(container, '[data-testid="tally-rub"]');
    expect($(container, '[data-testid="tally-made"]').getAttribute("data-marks")).toBe("5");
    const now = 5;
    const step = q.need > now ? "tally-add" : "tally-rub";
    for (let i = 0; i < Math.abs(q.need - now); i++) click(container, `[data-testid="${step}"]`);
    click(container, '[data-testid="check"]');
    expect(container.querySelector('[data-testid="reveal"]')).toBeNull();
  });

  it("shapes and position: the options are words or pictures to tap", () => {
    const { container, q } = first({ kind: "topic", topic: "position" }, "baboon", "choice");
    if (q.kind !== "choice") throw new Error();
    click(container, `[data-testid="option"][data-value="${q.answer}"]`);
    click(container, '[data-testid="check"]');
    expect(container.querySelector('[data-testid="reveal"]')).toBeNull();
  });
});

describe("pictures", () => {
  it("each thing on a ruler is drawn as itself — a paintbrush has bristles, not just a bar", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 400 && seen.size < 6; seed++) {
      const q = buildRound({ kind: "topic", topic: "measures" }, "baboon", rngFromSeed(seed))[0]!;
      if (q.figure?.kind !== "ruler" || seen.has(q.figure.thing)) continue;
      seen.add(q.figure.thing);
      const { container } = render(<App seed={seed} />);
      click(container, '[data-level="baboon"]');
      click(container, '[data-mode="measures"]');
      expect(container.querySelector(`[data-thing="${q.figure.thing}"]`), q.figure.thing).not.toBeNull();
      cleanup();
    }
    expect(seen.size).toBe(6);
  });
});

describe("splash blurbs", () => {
  it("follow the chosen animal", () => {
    const { container } = render(<App seed={SEED} />);
    const bonds = () => $(container, '[data-mode="number-bonds"] .mode__blurb').textContent;
    click(container, '[data-level="buffalo"]');
    expect(bonds()).toBe("pairs that make 10");
    click(container, '[data-level="baboon"]');
    expect(bonds()).toBe("pairs that make 100 or 1000");
  });
});

describe("story pictures", () => {
  it("a money question shows the thing with its price tag", () => {
    const { container, q } = first({ kind: "topic", topic: "money" }, "baboon", "coins");
    expect(container.querySelector('[data-testid="scene"]')).not.toBeNull();
    expect($(container, '[data-testid="scene-tag"]').textContent).toBe(q.scene!.items[0]!.tag);
  });
});
