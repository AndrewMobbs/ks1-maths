import { render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { AvatarAnimal } from "../avatar-art.ts";
import { DELIGHT_MS, type AvatarHandle } from "../avatar-runtime.ts";
import { Avatar } from "../avatar.tsx";
import { Fireworks, FIREWORKS_MS } from "../fireworks.tsx";

/**
 * A page for looking at the animals' reactions, built to `dist/avatars.html` beside the game
 * and never linked from it. It is where a new reaction is tried out and tuned before the game
 * uses it: every reaction on every animal, slowed down if wanted, on the game's paper or on the
 * fireworks' night sky, and inside the full-marks celebration as it would appear there.
 */
const ANIMALS: AvatarAnimal[] = ["buffalo", "capybara", "baboon"];
const NAMES: Record<AvatarAnimal, string> = { buffalo: "Buffalo", capybara: "Capybara", baboon: "Baboon" };
const SPEEDS = [1, 0.5, 0.25];
type Reaction = "delighted" | "correct" | "incorrect";
const REACTIONS: { kind: Reaction; label: string }[] = [
  { kind: "delighted", label: "Delighted (new)" },
  { kind: "correct", label: "Pleased" },
  { kind: "incorrect", label: "Disappointed" },
];

function Preview() {
  const [speed, setSpeed] = useState(1);
  const [night, setNight] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [party, setParty] = useState<{ animal: AvatarAnimal; id: number } | null>(null);
  const handles = useRef<Partial<Record<AvatarAnimal, AvatarHandle>>>({});

  const play = (animal: AvatarAnimal, kind: Reaction): void => {
    const h = handles.current[animal];
    if (kind === "delighted") h?.delighted();
    else if (kind === "correct") h?.correct();
    else h?.incorrect();
  };
  const allDelighted = (): void => ANIMALS.forEach((a) => play(a, "delighted"));

  // Over and over, with a breath between, for watching one detail.
  useEffect(() => {
    if (!repeat) return;
    allDelighted();
    const every = setInterval(allDelighted, DELIGHT_MS / speed + 700);
    return () => clearInterval(every);
  }, [repeat, speed]);

  useEffect(() => {
    if (!party) return;
    const done = setTimeout(() => setParty(null), FIREWORKS_MS);
    return () => clearTimeout(done);
  }, [party]);

  return (
    <div class={`preview${night ? " preview--night" : ""}`}>
      <header class="preview__head">
        <h1 class="preview__title">Animal reactions</h1>
        <p class="preview__note">A preview page, not part of the game. Delighted is new; pleased and disappointed are what the game uses now.</p>
      </header>

      <div class="preview__controls">
        <button type="button" class="button" onClick={allDelighted}>
          All three delighted
        </button>
        <span class="preview__group" role="radiogroup" aria-label="Speed">
          Speed
          {SPEEDS.map((s) => (
            <button type="button" role="radio" aria-checked={speed === s} class={`chip chip--small${speed === s ? " preview__on" : ""}`} onClick={() => setSpeed(s)}>
              {s === 1 ? "1×" : s === 0.5 ? "½×" : "¼×"}
            </button>
          ))}
        </span>
        <label class="preview__group">
          <input type="checkbox" checked={night} onChange={(e) => setNight(e.currentTarget.checked)} /> Night sky
        </label>
        <label class="preview__group">
          <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.currentTarget.checked)} /> Keep repeating delighted
        </label>
      </div>

      <div class="preview__animals">
        {ANIMALS.map((animal) => (
          <section class="preview__animal" data-animal={animal}>
            <h2 class="preview__name">{NAMES[animal]}</h2>
            {/* As in the game, the animal leaves its place while it is in the celebration. */}
            {party?.animal === animal ? (
              <span class="avatar" style={{ width: "220px", height: "220px" }} />
            ) : (
              <Avatar
                key={`${animal}-${speed}`}
                animal={animal}
                size={220}
                idle
                speed={speed}
                register={(h) => {
                  handles.current[animal] = h;
                }}
              />
            )}
            <div class="preview__buttons">
              {REACTIONS.map(({ kind, label }) => (
                <button type="button" class={`button${kind === "delighted" ? "" : " button--ghost"} preview__react`} data-react={kind} onClick={() => play(animal, kind)}>
                  {label}
                </button>
              ))}
              <button type="button" class="button button--ghost preview__react" data-react="party" onClick={() => setParty({ animal, id: Date.now() })}>
                With the fireworks
              </button>
            </div>
          </section>
        ))}
      </div>
      <p class="preview__note">To see the still pose used when a device asks for reduced motion, turn that setting on and press a reaction.</p>

      {party && (
        <div key={party.id} onClick={() => setParty(null)}>
          <Fireworks>
            <Avatar animal={party.animal} size={200} idle speed={speed} register={(h) => h.delighted()} />
          </Fireworks>
        </div>
      )}
    </div>
  );
}

const root = typeof document !== "undefined" ? document.getElementById("root") : null;
if (root) render(<Preview />, root);
