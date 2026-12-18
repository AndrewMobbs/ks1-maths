// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AVATAR_MARKUP, AVATAR_RHYTHM } from "../../src/ui/avatar-art.ts";
import { type AvatarHandle, DELIGHT_MS, startAvatar } from "../../src/ui/avatar-runtime.ts";

/**
 * The ported runtime, driven in happy-dom.
 *
 * What is proved here is the *shape* of the thing: what a reaction puts on the animal, that a
 * second reaction supersedes the first, and that nothing is left running when the animal goes
 * away. That the ported numbers match the artists' animation exactly is a question for a real
 * browser, and `test/build/avatar-parity.test.ts` answers it frame by frame against the
 * delivered file.
 */
const STYLED =
  "[data-blush], [data-reveal-brows], [data-happy-eyes], [data-delighted-eyes], [data-head], [data-muzzle], [data-eye], [data-hand], [data-fruit], [data-sparkles], [data-sparkle], [data-ear], [id$='-character']";

function mount(animal: "buffalo" | "capybara" | "baboon" = "buffalo"): { root: SVGSVGElement; handle: AvatarHandle } {
  const host = document.createElement("div");
  host.innerHTML = AVATAR_MARKUP[animal];
  document.body.append(host);
  const root = host.querySelector("svg")!;
  return { root, handle: startAvatar(root, AVATAR_RHYTHM[animal]) };
}

/** Every `style` the runtime is allowed to write, as one comparable string per element. */
function styled(root: Element): string[] {
  return [...root.querySelectorAll(STYLED)].map((el) => `${el.id}|${el.getAttribute("style") ?? ""}`);
}

/** The mouths the runtime morphs: anything carrying a pleased or disappointed target. */
function mouths(root: Element): string[] {
  return [...root.querySelectorAll("[data-pleased], [data-disappointed], [data-delighted]")].map((el) => el.getAttribute("d") ?? "");
}

const opacityOf = (root: Element, selector: string): number =>
  Number(/opacity:\s*([\d.]+)/.exec(root.querySelector(selector)?.getAttribute("style") ?? "")?.[1] ?? 0);

function pump(frames: number): void {
  for (let i = 0; i < frames; i += 1) vi.advanceTimersByTime(16);
}

let hosts: Element[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  hosts = [];
});

afterEach(() => {
  hosts.forEach((host) => host.remove());
  vi.useRealTimers();
});

function mounted(animal: "buffalo" | "capybara" | "baboon" = "buffalo"): { root: SVGSVGElement; handle: AvatarHandle } {
  const mountedAnimal = mount(animal);
  hosts.push(mountedAnimal.root.parentElement!);
  return mountedAnimal;
}

describe("the runtime an answer talks to", () => {
  it("returns the three calls the game uses", () => {
    const { handle } = mounted();
    expect(typeof handle.correct).toBe("function");
    expect(typeof handle.incorrect).toBe("function");
    expect(typeof handle.delighted).toBe("function");
    expect(typeof handle.stop).toBe("function");
  });

  it("puts a blush on the cheeks for a right answer, and leaves the brows alone", () => {
    const { root, handle } = mounted();
    handle.correct();
    pump(4);
    expect(opacityOf(root, "[data-blush]")).toBeGreaterThan(0);
    expect(root.querySelector("[data-reveal-brows]")!.hasAttribute("style"), "the brows belong to a miss").toBe(false);
  });

  it("puts brows on the face for a miss, and no blush", () => {
    const { root, handle } = mounted();
    handle.incorrect();
    pump(20);
    expect(opacityOf(root, "[data-reveal-brows]")).toBeGreaterThan(0);
    expect(root.querySelector("[data-blush]")!.hasAttribute("style"), "a miss does not blush").toBe(false);
  });

  it("hands a second reaction over from the first without leaving it behind", () => {
    const { root, handle } = mounted();
    handle.correct();
    pump(16);
    expect(opacityOf(root, "[data-blush]")).toBeGreaterThan(0);
    handle.incorrect();
    pump(16);
    expect(root.querySelector("[data-blush]")!.hasAttribute("style"), "the blush outlived its reaction").toBe(false);
    expect(opacityOf(root, "[data-reveal-brows]")).toBeGreaterThan(0);
  });

  it("ends the reaction and takes the face home", () => {
    const { root, handle } = mounted();
    const restStyle = styled(root);
    const restMouth = mouths(root);
    handle.correct();
    pump(60);
    expect(styled(root)).not.toEqual(restStyle);
    expect(mouths(root)).not.toEqual(restMouth);
    pump(60);
    expect(styled(root), "a face left holding the pose").toEqual(restStyle);
    expect(mouths(root), "a mouth left mid-grin").toEqual(restMouth);
  });

  it("leaves no loop behind when it is stopped mid-reaction", () => {
    const { root, handle } = mounted();
    const restStyle = styled(root);
    const restMouth = mouths(root);
    handle.correct();
    pump(8);
    expect(styled(root), "the reaction should have gotten underway before stop").not.toEqual(restStyle);
    handle.stop();
    pump(200);
    expect(styled(root)).toEqual(restStyle);
    expect(mouths(root)).toEqual(restMouth);
  });

  it("still answers where Element.animate is missing", () => {
    const animate = Element.prototype.animate;
    delete (Element.prototype as { animate?: typeof animate }).animate;
    try {
      const { root, handle } = mounted();
      handle.incorrect();
      pump(20);
      expect(opacityOf(root, "[data-reveal-brows]")).toBeGreaterThan(0);
      handle.stop();
    } finally {
      Element.prototype.animate = animate;
    }
  });

  it("breathes while it runs, and stops breathing when it is stopped", () => {
    const { root, handle } = mounted();
    const character = root.querySelector("[id$='-character']")!;
    expect(character.getAnimations(), "the breath is what says the animal is alive").toHaveLength(1);
    handle.stop();
    expect(character.getAnimations()).toHaveLength(0);
  });
});

describe("delighted, for full marks", () => {
  for (const animal of ["buffalo", "capybara", "baboon"] as const) {
    it(`${animal}: grins, shows the sparkles and hops, then goes home and breathes again`, () => {
      const { root, handle } = mounted(animal);
      const restStyle = styled(root);
      const restMouth = mouths(root);
      const character = root.querySelector("[id$='-character']")!;
      handle.delighted();
      pump(20);
      expect(opacityOf(root, "[data-sparkles]")).toBeGreaterThan(0);
      expect(opacityOf(root, "[data-blush]")).toBeGreaterThan(0);
      expect(character.getAttribute("style") ?? "", "the animal hops").toMatch(/translateY\(-/);
      expect(character.getAnimations(), "the breath would hold the hop down").toHaveLength(0);
      expect(mouths(root)).not.toEqual(restMouth);
      pump(Math.ceil(DELIGHT_MS / 16) + 4);
      expect(styled(root), "a face left holding the pose").toEqual(restStyle);
      expect(mouths(root), "a mouth left mid-grin").toEqual(restMouth);
      expect(character.getAnimations(), "breathing again afterwards").toHaveLength(1);
    });
  }

  it("outlasts a plain right answer", () => {
    const { root, handle } = mounted();
    handle.delighted();
    pump(Math.ceil(2000 / 16));
    expect(opacityOf(root, "[data-sparkles]")).toBeGreaterThan(0);
  });

  it("is handed over cleanly by the next reaction, and leaves nothing when stopped", () => {
    const { root, handle } = mounted("baboon");
    const restStyle = styled(root);
    handle.delighted();
    pump(10);
    handle.correct();
    pump(4);
    expect(root.querySelector("[data-sparkles]")!.hasAttribute("style"), "the sparkles outlived their reaction").toBe(false);
    handle.delighted();
    pump(10);
    handle.stop();
    pump(50);
    expect(styled(root)).toEqual(restStyle);
    expect(root.querySelector("[id$='-character']")!.getAnimations(), "a stopped animal stays still").toHaveLength(0);
  });

  it("plays at the speed it is given", () => {
    const host = document.createElement("div");
    host.innerHTML = AVATAR_MARKUP.buffalo;
    document.body.append(host);
    hosts.push(host);
    const root = host.querySelector("svg")!;
    const handle = startAvatar(root, AVATAR_RHYTHM.buffalo, { speed: 0.5 });
    handle.delighted();
    pump(Math.ceil((DELIGHT_MS * 1.5) / 16));
    expect(opacityOf(root, "[data-sparkles]"), "half speed is still going at one and a half times").toBeGreaterThan(0);
    pump(Math.ceil(DELIGHT_MS / 16) + 4);
    expect(root.querySelector("[data-sparkles]")!.hasAttribute("style")).toBe(false);
    handle.stop();
  });
});
