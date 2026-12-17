import baboonSvg from "../../avatars/baboon.svg?raw";
import buffaloSvg from "../../avatars/buffalo.svg?raw";
import capybaraSvg from "../../avatars/capybara.svg?raw";
import { stripScript, vetted } from "./svg-source.ts";

/**
 * The three delivered avatars, ready to put in the page.
 *
 * `avatars/*.svg` is the source of the art and is committed. Each file is a picture *and* a
 * program: the artists ship their own `<script>`, which breathes, blinks and reacts. Only the
 * picture travels — the behaviour lives in `avatar-runtime.ts`, which is that script ported to
 * TypeScript so the game can type it, test it, and hold it against the delivered file
 * (`test/build/avatar-parity.test.ts`). Two copies of their code running against the same
 * elements is the failure mode this file exists to prevent, and `test/build/artifact.test.ts`
 * checks the built file really does carry only the picture.
 *
 * What the port reaches for is in the markup: the `data-*` hooks. They are the contract between
 * the artists' drawing and our animation, so a re-export that renames one is a test failure
 * rather than an animal that has quietly stopped answering.
 */
export type AvatarAnimal = "buffalo" | "capybara" | "baboon";

/**
 * One animal's resting rhythm, in milliseconds and viewBox units: how long a breath takes and
 * how far the torso rises, and how long a blink lasts and when the first one comes.
 */
export interface Rhythm {
  cycle: number;
  rise: number;
  width: number;
  height: number;
  firstBlink: number;
  blink: number;
}

/**
 * Copied by hand out of each file's `const rhythm = { … }`, and pinned to it by
 * `test/ui/avatar-art.test.ts`, which reads the delivered files and compares. The numbers are
 * what the artists set for each animal — the capybara breathes slowly and blinks late, the
 * baboon is quickest — and the build cannot read them out of the markup, because the markup
 * ships without the script they lived in.
 */
export const AVATAR_RHYTHM: Record<AvatarAnimal, Rhythm> = {
  buffalo: { cycle: 4050, rise: 0.9, width: 1.008, height: 1.009, firstBlink: 2300, blink: 180 },
  capybara: { cycle: 4900, rise: 0.6, width: 1.007, height: 1.006, firstBlink: 3900, blink: 205 },
  baboon: { cycle: 3400, rise: 1.1, width: 1.006, height: 1.01, firstBlink: 3050, blink: 155 },
};

export const AVATAR_MARKUP: Record<AvatarAnimal, string> = {
  buffalo: vetted(stripScript(buffaloSvg)),
  capybara: vetted(stripScript(capybaraSvg)),
  baboon: vetted(stripScript(baboonSvg)),
};
