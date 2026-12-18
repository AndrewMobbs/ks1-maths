import { useMemo, useRef } from "preact/hooks";
import { AVATAR_MARKUP, AVATAR_RHYTHM, type AvatarAnimal } from "./avatar-art.ts";
import { vetted } from "./svg-source.ts";
import { startAvatar, type AvatarHandle } from "./avatar-runtime.ts";

/**
 * One delivered animal in the page.
 *
 * The picture is put in the DOM exactly as the artists drew it, and the runtime is asked to
 * move it only when `idle` is set. That is the difference between screen 1 and a round: the
 * splash shows three animals at rest, as icons, with nothing animating and nothing to start;
 * in play, the one beside the answers breathes and blinks until an answer arrives.
 *
 * `register` is how the game gets a handle on the animal — the app calls `correct()` or
 * `incorrect()` on the tap. It is deliberately not a prop that changes with the answer: the
 * reaction never becomes a class or an attribute on the card, so the card a child is aiming at
 * cannot say in its markup what the answer was (spec §9). `register` is kept out of the
 * effect's dependencies for the same reason — a parent passing a fresh arrow on every render
 * must not restart the animal's breathing mid-round.
 */
export interface AvatarProps {
  animal: AvatarAnimal;
  /** The square it occupies, in CSS pixels. The drawing itself is a 256-unit circle. */
  size: number;
  /** Breathe and blink. Left off, the animal is a still picture. */
  idle?: boolean;
  register?: (handle: AvatarHandle) => void;
  /** Reaction playback speed, for the preview page. Read once, when the animal starts. */
  speed?: number;
}

/**
 * One parsed copy of each animal, kept as a template and never mounted.
 *
 * The picture reaches the DOM the way a browser means it to: the markup is parsed as the XML it
 * is, the `<svg>` that comes out is checked, and a fresh `importNode` of it is appended. Nothing
 * in the page is ever built by writing a string of HTML, so there is no place for a `<script>`
 * or a handler to sneak in — and `vetted` still says so first, with a reason, at build time.
 */
const TEMPLATES = new Map<AvatarAnimal, SVGSVGElement>();

function picture(animal: AvatarAnimal): SVGSVGElement | null {
  let template = TEMPLATES.get(animal);
  if (!template) {
    const parsed = new DOMParser().parseFromString(vetted(AVATAR_MARKUP[animal]), "image/svg+xml");
    const root = parsed.querySelector("svg");
    if (!root || parsed.querySelector("parsererror")) return null;
    template = root as SVGSVGElement;
    TEMPLATES.set(animal, template);
  }
  return document.importNode(template, true) as SVGSVGElement;
}

export function Avatar({ animal, size, idle = false, register, speed }: AvatarProps) {
  // The animal lives as long as the element does: one runtime per mounted picture, stopped when
  // it goes away. A ref callback rather than an effect, because a callback runs with the commit
  // that puts the card on screen, while preact defers its effect queue to the next frame. The
  // difference is visible to a child and to a driver: with an effect the gutter is empty for a
  // frame beside a card already showing its clock, and a tap that fast reaches an animal nobody
  // has handed over yet. It also keeps the breath in one place — a fresh `register` arrow from a
  // re-render must not restart it mid-round, and a ref callback does not run on re-render.
  const running = useRef<AvatarHandle | null>(null);
  // The handle-off is read through a ref, never captured: the app passes a fresh arrow on every
  // render, and if that arrow were a dependency the callback below would change identity with it.
  const handOff = useRef(register);
  handOff.current = register;

  // One callback per animal, stable across renders — which is the whole point. Preact treats a
  // changed ref as detach-then-attach: with a callback made fresh each render, every re-render of
  // the card (and a miss re-renders it, to put its mark on the option) stopped the animal mid-
  // gesture and started a new one, so the answer the child just gave was wiped off her face.
  const mount = useMemo(
    () => (host: HTMLSpanElement | null): void => {
      if (!host) {
        // Detach: preact calls the ref with null when the element goes away. A question that ends,
        // a round that ends, or going home must not leave an animal breathing off-screen with a
        // frame loop behind her.
        running.current?.stop();
        running.current = null;
        return;
      }
      const svg = picture(animal);
      // The delivered markup always has an `<svg>` and is well-formed XML; if it somehow is not,
      // the box stays empty rather than taking the round down with it.
      if (!svg) return;
      host.replaceChildren(svg);
      if (!idle) return; // a splash icon is a picture, and nothing is started to stop later
      const started = startAvatar(svg, AVATAR_RHYTHM[animal], { speed });
      running.current = started;
      handOff.current?.(started);
    },
    [animal, idle, speed],
  );

  return (
    <span
      ref={mount}
      class="avatar"
      data-testid="avatar"
      data-animal={animal}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
}
