import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { AVATAR_MARKUP, AVATAR_RHYTHM } from "../../src/ui/avatar-art.ts";
import { vetted } from "../../src/ui/svg-source.ts";

/**
 * The delivered artwork, as the build carries it.
 *
 * This file reads `avatars/*.svg` itself and compares it against what the module exports, so
 * the module cannot be tuned to itself: re-export the animals with different numbers, or with
 * the artists' `<script>` still in the markup, and this fails. What the runtime then *does*
 * with those hooks is proved against the delivered file in a real browser by
 * `test/build/avatar-parity.test.ts`.
 */
// Every animal is drawn with these, and the runtime's reactions reach for them: the face
// morphs (`data-pleased` / `data-disappointed`), the head and muzzle move, the eyes scale,
// the cheeks take a blush. The rest are optional and drawn by some animals only — the buffalo
// has no hand, the baboon has no fruit and no happy-eyes, the capybara has one eye group and
// no brows — which is why the runtime asks for each of those and moves on when it is absent.
const CORE_HOOKS = [
  "data-eye",
  "data-head",
  "data-muzzle",
  "data-pleased",
  "data-disappointed",
  "data-delighted",
  "data-sparkles",
  "data-blush",
  "data-feedback-avatar",
];
const ANIMALS = ["buffalo", "capybara", "baboon"] as const;

/** The `data-*` hooks the delivered *picture* declares, ignoring the artists' own script. */
function declaredHooks(raw: string): string[] {
  const markup = raw.replace(/<script[\s\S]*?<\/script>/g, "");
  return [...new Set([...markup.matchAll(/\s(data-[a-z-]+)\s*=/g)].map((m) => m[1]!))];
}

/** The artists' `const rhythm = { … }` literal, read as keys and numbers. */
function rhythmOf(literal: string): Record<string, number> {
  const fields: Record<string, number> = {};
  for (const pair of literal.matchAll(/([a-zA-Z]+):\s*(-?\d+(?:\.\d+)?)/g)) fields[pair[1]!] = Number(pair[2]);
  return fields;
}

describe("the delivered avatars", () => {
  for (const animal of ANIMALS) {
    it(`carries ${animal}'s markup with every hook the delivered picture declares`, () => {
      const raw = readFileSync(resolve("avatars", `${animal}.svg`), "utf8");
      const markup = AVATAR_MARKUP[animal];
      expect(markup).toContain("<svg");
      // The artists ship their own script; the app runs the port in `avatar-runtime.ts`, and
      // an inlined `<script>` would be a second copy of their code, running unscoped.
      expect(markup).not.toMatch(/<script|<\?xml|<!--|<!\[CDATA\[/);
      for (const hook of CORE_HOOKS) {
        expect(markup, `${animal}: the runtime reaches for ${hook}`).toMatch(new RegExp(`\\s${hook}\\s*=`));
      }
      for (const hook of declaredHooks(raw)) {
        expect(markup, `${animal}: the picture declares ${hook}`).toMatch(new RegExp(`\\s${hook}\\s*=`));
      }
      expect(markup).toContain(`data-feedback-avatar="${animal}"`);
    });

    it(`carries ${animal}'s own rhythm, copied from the file`, () => {
      const raw = readFileSync(resolve("avatars", `${animal}.svg`), "utf8");
      const want = /const rhythm = \{[^}]*\}/.exec(raw)?.[0];
      expect(want, "the file no longer carries a rhythm literal the build can read").toBeTruthy();
      expect(AVATAR_RHYTHM[animal]).toEqual(rhythmOf(want!));
    });
  }

  it("refuses markup that carries anything executable", () => {
    // The art is a committed file, not user input — but it is still a string handed to the DOM,
    // so what may travel in it is decided here rather than assumed.
    expect(() => vetted(`<svg><script>alert(1)</script></svg>`)).toThrow(/script/);
    expect(() => vetted(`<svg><g onclick="steal()"/></svg>`)).toThrow(/handler/);
    expect(() => vetted(`<svg><a href="javascript:steal()"/></svg>`)).toThrow(/javascript:/);
    expect(() => vetted(`<svg><iframe src="https://example.test"></iframe></svg>`)).toThrow(/iframe/);
    for (const animal of ANIMALS) expect(() => vetted(AVATAR_MARKUP[animal]), animal).not.toThrow();
  });

  it("ships the buffalo's rhythm the artists set", () => {
    expect(AVATAR_RHYTHM.buffalo).toEqual({
      cycle: 4050,
      rise: 0.9,
      width: 1.008,
      height: 1.009,
      firstBlink: 2300,
      blink: 180,
    });
  });
});
