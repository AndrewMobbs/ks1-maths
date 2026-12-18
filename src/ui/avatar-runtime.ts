import type { Rhythm } from "./avatar-art.ts";

/**
 * The avatars' own animation, ported from the script the artists ship inside `avatars/*.svg`.
 *
 * It is a port, not a rewrite, and it stays structurally faithful on purpose: the delivered
 * script and this one are run side by side, frame by frame, by `test/build/avatar-parity.test.ts`,
 * which compares the numbers the two produce. Every constant below — the 1550 ms a reaction
 * lasts, the 230/1130/420 shape of its envelope, the head lifting 3.6 units, the brows fading
 * in over the amount, the blink narrowing an eye to `.09` of its height — is the artists' value
 * in the artists' order. If a number changes here, that test says so.
 *
 * Three things differ from their file, because a component is not a document:
 *
 * - the root is an argument rather than `document.documentElement`, so three animals can live
 *   in one page without animating each other;
 * - the per-animal `rhythm` is an argument, read from the delivered files by `avatar-art.ts`;
 * - the life cycle is explicit: `stop()` replaces their `svg.isConnected` check, because
 *   preact tears the element down and nothing else would cancel the loop.
 *
 * The artists' public API was `window.avatar.correct()` / `.incorrect()`. Here it is the handle
 * below, and the game calls it at the tap — never a class, never an attribute, so the card a
 * child is aiming at never says in its markup what the answer was (spec §9).
 */
export interface AvatarHandle {
  correct(): void;
  incorrect(): void;
  /** Full marks: a bigger, longer joy than `correct()`, sized to sit beside the fireworks. */
  delighted(): void;
  stop(): void;
}

export interface AvatarOptions {
  /** Plays the reactions slower or faster: ½ is half speed. For the preview page; the game leaves it at 1. */
  speed?: number;
}

type Reaction = "correct" | "incorrect" | "delighted";

/** The artists' numbers for the resting animal: one breath, and the occasional blink. */
const BREATH_ORIGIN = "128px 235px";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** A reaction, end to end: it ramps in, holds, and goes home again. */
const REACTION_MS = 1550;
const RAMP_IN_MS = 230;
const HOLD_UNTIL_MS = 1130;
const RAMP_OUT_MS = 420;
/** How long the still pose is held when motion is turned down (spec §11). */
const STILL_POSE_MS = 950;
/** The blink's own randomness: when the first one comes, and how long the gap between them is. */
const FIRST_BLINK_JITTER_MS = 650;
const BLINK_GAP_MS = 3400;
const BLINK_GAP_JITTER_MS = 3300;
const NARROW_TO = ".09";

/**
 * Delighted, end to end. It is ours, not the artists' — they drew pleased and disappointed —
 * and it is the one to tune: three hops with a squash on each landing, then the head rocking
 * from side to side, all under the sparkles, and home before the fireworks finish (4200ms).
 */
export const DELIGHT_MS = 3600;
const DELIGHT_RAMP_IN_MS = 200;
const DELIGHT_HOLD_UNTIL_MS = 3150;
const DELIGHT_RAMP_OUT_MS = 450;
const HOPS = 3;
const HOP_MS = 500;
const HOPS_FROM_MS = 80;
/** How high a hop goes, in viewBox units: the bodies are drawn on below the crop to cover it. */
const HOP_HEIGHT = 10;
const ROCK_MS = 520;
const SPARKLE_MS = 760;
const SPARKLE_STAGGER_MS = 190;

const NUMBERS = /-?(?:\d*\.\d+|\d+)/g;

/**
 * Mark an animation's `finished` promise as already dealt with.
 *
 * WAAPI rejects `finished` with an AbortError when an animation is cancelled, and this runtime
 * cancels on purpose: a blink that runs into an answer, an animal that leaves the screen when
 * the round ends. Nothing has gone wrong in either case, so the rejection is handled here
 * instead of surfacing as an unhandled rejection no one can act on.
 */
function unheld(animation: Animation): Animation {
  animation.finished?.catch(() => {});
  return animation;
}

const clamp = (value: number): number => Math.max(0, Math.min(1, value));

function ease(value: number): number {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}

/**
 * Morph a mouth between its resting `d` and the target the artists wrote in the file
 * (`data-pleased` / `data-disappointed`). They keep those two paths in step by hand — same
 * command sequence, different control points — so the numbers can be interpolated one by one.
 */
function morph(path: SVGPathElement, targetAttribute: string): { draw: (amount: number) => void; reset: () => void } {
  const resting = path.getAttribute("d") ?? "";
  const from = (resting.match(NUMBERS) ?? []).map(Number);
  const to = (path.getAttribute(targetAttribute) ?? "").match(NUMBERS)?.map(Number) ?? [];
  return {
    draw(amount: number): void {
      let index = 0;
      path.setAttribute(
        "d",
        resting.replace(NUMBERS, () => {
          const i = index;
          index += 1;
          const start = from[i] ?? 0;
          return (start + ((to[i] ?? start) - start) * amount).toFixed(2);
        }),
      );
    },
    reset(): void {
      path.setAttribute("d", resting);
    },
  };
}

/** Start one animal resting: breathing, and blinking now and then. */
export function startAvatar(root: SVGSVGElement, rhythm: Rhythm, options: AvatarOptions = {}): AvatarHandle {
  const speed = options.speed && options.speed > 0 ? options.speed : 1;
  const character = root.querySelector<SVGGraphicsElement>("[id$='-character']");
  const eyes = [...root.querySelectorAll<SVGGraphicsElement>("[data-eye]")];
  const motion = window.matchMedia(REDUCED_MOTION);
  let stopped = false;
  let breath: Animation | null = null;
  let blinks: Animation[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Set while a reaction is playing, so a blink does not interrupt it and a second answer can
  // put down the first cleanly. It is the same variable the reaction's own reset clears.
  let endReaction: (() => void) | null = null;

  function clearIdle(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    breath?.cancel();
    breath = null;
    for (const blink of blinks) blink.cancel();
    blinks = [];
  }

  function blink(): void {
    // Finish an existing blink naturally if an answer arrives mid-blink: the eye's independent
    // `scale` composes with the transform the reaction writes.
    if (!endReaction && !document.hidden) {
      blinks = eyes.map((eye) =>
        unheld(eye.animate(
          [
            { scale: "1 1", offset: 0, easing: "ease-in-out" },
            { scale: `1 ${NARROW_TO}`, offset: 0.39 },
            { scale: `1 ${NARROW_TO}`, offset: 0.5, easing: "ease-in-out" },
            { scale: "1 1", offset: 1 },
          ],
          { duration: rhythm.blink },
        )),
      );
    }
    timer = setTimeout(blink, BLINK_GAP_MS + Math.random() * BLINK_GAP_JITTER_MS);
  }

  function refreshIdle(): void {
    clearIdle();
    if (stopped || motion.matches || character === null || typeof character.animate !== "function") return;
    // Anchor the inhale low on the torso, so the face, hand, scarf and fruit follow the chest
    // while the meadow and the water stay still.
    const rest = "translateY(0px) scale(1, 1)";
    const inhale = `translateY(${-rhythm.rise}px) scale(${rhythm.width}, ${rhythm.height})`;
    breath = unheld(
      character.animate(
        [
          { transform: rest, transformOrigin: BREATH_ORIGIN, offset: 0, easing: "ease-in-out" },
          { transform: inhale, transformOrigin: BREATH_ORIGIN, offset: 0.43, easing: "ease-in-out" },
          { transform: rest, transformOrigin: BREATH_ORIGIN, offset: 1 },
        ],
        { duration: rhythm.cycle, iterations: Infinity },
      ),
    );
    timer = setTimeout(blink, rhythm.firstBlink + Math.random() * FIRST_BLINK_JITTER_MS);
  }

  function react(kind: Reaction): void {
    if (stopped) return;
    // A new answer supersedes the previous one on this animal only.
    endReaction?.();
    const correct = kind !== "incorrect";
    const delight = kind === "delighted";

    const head = root.querySelector<SVGGraphicsElement>("[data-head]");
    const muzzle = root.querySelector<SVGGraphicsElement>("[data-muzzle]");
    const brows = root.querySelector<SVGGraphicsElement>("[data-reveal-brows]");
    const fruit = root.querySelector<SVGGraphicsElement>("[data-fruit]");
    const hand = root.querySelector<SVGGraphicsElement>("[data-hand]");
    const happyEyes = root.querySelector<SVGGraphicsElement>("[data-happy-eyes]");
    const cheeks = root.querySelector<SVGGraphicsElement>("[data-blush]");
    // Delighted reaches for a few more: the whole animal hops, so it needs the character; the
    // sparkles; an ear that flaps; and crescent eyes for an animal not drawn with happy ones.
    const body = delight ? character : null;
    const sparkleLayer = delight ? root.querySelector<SVGGraphicsElement>("[data-sparkles]") : null;
    const sparkles = delight ? [...root.querySelectorAll<SVGGraphicsElement>("[data-sparkle]")] : [];
    const ears = delight ? [...root.querySelectorAll<SVGGraphicsElement>("[data-ear]")] : [];
    const joyEyes = delight ? (root.querySelector<SVGGraphicsElement>("[data-delighted-eyes]") ?? happyEyes) : happyEyes;
    // Not every animal is drawn with every part: the buffalo has no hand, the baboon no fruit
    // and no crescent eyes. The reaction moves what the drawing has.
    const parts = [head, muzzle, ...eyes, brows, fruit, hand, joyEyes, cheeks, body, sparkleLayer, ...sparkles, ...ears].filter(
      (part): part is SVGGraphicsElement => part !== null,
    );
    const originals = parts.map((part) => part.getAttribute("style"));
    const target = delight ? "data-delighted" : correct ? "data-pleased" : "data-disappointed";
    // The breath is a running animation on the character; it would hold the hop down.
    if (body) clearIdle();
    const mouths = [...root.querySelectorAll<SVGPathElement>(`[${target}]`)].map((path) => morph(path, target));

    let frame = 0;
    let hold: ReturnType<typeof setTimeout> | undefined;
    let finished = false;

    function reset(): void {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(frame);
      if (hold !== undefined) clearTimeout(hold);
      motion.removeEventListener("change", onPreferenceChange);
      for (const mouth of mouths) mouth.reset();
      parts.forEach((part, i) => {
        const original = originals[i];
        if (original === null) part.removeAttribute("style");
        else part.setAttribute("style", original);
      });
      endReaction = null;
      if (body) refreshIdle();
    }

    function pleased(amount: number, lift: number, wave: number): void {
      for (const mouth of mouths) mouth.draw(amount);
      if (cheeks) cheeks.style.opacity = String(0.75 * amount);
      if (head) head.style.transform = `translateY(${-3.6 * lift}px) rotate(${-1.6 * lift}deg)`;
      for (const eye of eyes) {
        if (happyEyes) {
          // The closed crescent stays centred while the open eye narrows into it.
          eye.style.opacity = String(1 - amount);
          eye.style.transform = `scaleY(${1 - 0.85 * amount})`;
        } else {
          eye.style.transform = `translateY(${-1.3 * amount}px) scale(${1 + 0.09 * amount})`;
        }
      }
      if (happyEyes) happyEyes.style.opacity = String(amount);
      if (hand) hand.style.transform = `rotate(${-8 * wave}deg)`;
      if (fruit) fruit.style.transform = `rotate(${2.8 * lift}deg)`;
    }

    /**
     * `elapsed` drives the motion; `amount` is the face, ramped in and out. With motion turned
     * down, `moving` is false and the face is held with the animal still.
     */
    function delighted(amount: number, elapsed: number, moving: boolean): void {
      for (const mouth of mouths) mouth.draw(amount);
      if (cheeks) cheeks.style.opacity = String(0.9 * amount);
      for (const eye of eyes) {
        if (joyEyes) {
          eye.style.opacity = String(1 - amount);
          eye.style.transform = `scaleY(${1 - 0.85 * amount})`;
        } else {
          eye.style.transform = `scale(${1 + 0.12 * amount})`;
        }
      }
      if (joyEyes) joyEyes.style.opacity = String(amount);

      // Three hops: up on a stretch, down on a squash. Then the head rocks.
      const hopping = elapsed - HOPS_FROM_MS;
      const inHops = moving && hopping >= 0 && hopping < HOPS * HOP_MS;
      const h = inHops ? (hopping % HOP_MS) / HOP_MS : 0;
      const air = inHops ? Math.sin(Math.PI * h) : 0;
      const land = inHops ? (1 - air) ** 4 : 0;
      const rocking = moving ? clamp((elapsed - HOPS_FROM_MS - HOPS * HOP_MS) / 200) * amount : 0;
      const rock = Math.sin(((elapsed - HOPS_FROM_MS - HOPS * HOP_MS) / ROCK_MS) * Math.PI * 2) * rocking;
      if (body) {
        const sy = 1 + 0.045 * air - 0.07 * land;
        const sx = 1 - 0.03 * air + 0.06 * land;
        body.style.transformOrigin = BREATH_ORIGIN;
        body.style.transform = `translateY(${-HOP_HEIGHT * air * amount}px) scale(${sx}, ${sy})`;
      }
      if (head) head.style.transform = `translateY(${-3 * air - 2 * amount}px) rotate(${-3 * air + 6 * rock}deg)`;
      const t = moving ? elapsed / 1000 : 0;
      if (hand) hand.style.transform = `rotate(${(moving ? -18 * Math.sin(t * Math.PI * 2 * 3.2) : -10) * amount}deg)`;
      if (fruit) fruit.style.transform = `rotate(${(7 * Math.sin(t * Math.PI * 2 * 1.9) * (air + rocking)) * amount}deg)`;
      for (const ear of ears) ear.style.transform = `rotate(${-14 * Math.sin(t * Math.PI * 2 * 2.6) * amount}deg)`;

      if (sparkleLayer) sparkleLayer.style.opacity = String(amount);
      sparkles.forEach((sparkle, i) => {
        if (!moving) {
          sparkle.style.transform = "scale(1)";
          return;
        }
        const local = (elapsed - i * SPARKLE_STAGGER_MS) / SPARKLE_MS;
        const pulse = local < 0 ? 0 : Math.abs(Math.sin(Math.PI * local));
        sparkle.style.opacity = String(pulse);
        sparkle.style.transform = `rotate(${local * 50}deg) scale(${0.3 + 0.85 * pulse})`;
      });
    }

    function disappointed(amount: number, turn: number): void {
      for (const mouth of mouths) mouth.draw(amount);
      if (brows) brows.style.opacity = String(amount);
      if (head) {
        head.style.transform =
          `translate(${turn * 2.5}px, ${amount * 1.3}px) rotate(${turn * 2.1}deg) scaleX(${1 - Math.abs(turn) * 0.018})`;
      }
      if (muzzle) muzzle.style.transform = `translateX(${turn * 3.2}px)`;
      for (const eye of eyes) {
        eye.style.transform = `translate(${turn * 1.5}px, ${amount * 1.8}px) scaleY(${1 - amount * 0.23})`;
      }
      if (fruit) fruit.style.transform = `rotate(${-turn * 2.4}deg)`;
    }

    // With motion turned down the same information is a single still pose, not a gesture
    // frozen part-way through it.
    function stillCue(): void {
      cancelAnimationFrame(frame);
      if (delight) delighted(1, 0, false);
      else if (correct) pleased(1, 0, 0);
      else disappointed(1, 0);
      hold = setTimeout(reset, (delight ? DELIGHT_MS : STILL_POSE_MS) / speed);
    }
    function onPreferenceChange(): void {
      if (motion.matches) stillCue();
    }

    const start = performance.now();
    function tick(now: number): void {
      const elapsed = (now - start) * speed;
      if (elapsed >= (delight ? DELIGHT_MS : REACTION_MS) || stopped) {
        reset();
        return;
      }
      if (delight) {
        const joy = ease(elapsed / DELIGHT_RAMP_IN_MS) * (1 - ease((elapsed - DELIGHT_HOLD_UNTIL_MS) / DELIGHT_RAMP_OUT_MS));
        delighted(joy, elapsed, true);
        frame = requestAnimationFrame(tick);
        return;
      }
      const amount = ease(elapsed / RAMP_IN_MS) * (1 - ease((elapsed - HOLD_UNTIL_MS) / RAMP_OUT_MS));
      if (correct) {
        const phase = clamp((elapsed - 100) / 1020);
        const lift = Math.sin(Math.PI * phase) ** 2;
        const wave = Math.sin(phase * Math.PI * 3) * lift;
        pleased(amount, lift, wave);
      } else {
        const phase = clamp((elapsed - 150) / 1030);
        const turn = Math.sin(phase * Math.PI * 3) * Math.sin(phase * Math.PI) * (1.35 - 0.65 * phase);
        disappointed(amount, turn);
      }
      frame = requestAnimationFrame(tick);
    }

    endReaction = reset;
    motion.addEventListener("change", onPreferenceChange);
    if (motion.matches) stillCue();
    else frame = requestAnimationFrame(tick);
  }

  motion.addEventListener("change", refreshIdle);
  refreshIdle();

  return {
    correct(): void {
      react("correct");
    },
    incorrect(): void {
      react("incorrect");
    },
    delighted(): void {
      react("delighted");
    },
    stop(): void {
      if (stopped) return;
      stopped = true;
      endReaction?.();
      motion.removeEventListener("change", refreshIdle);
      clearIdle();
    },
  };
}
