import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type {
  TallyQuestion,
  BoxesQuestion,
  ChoiceQuestion,
  ShadeQuestion,
  ClockDrawQuestion,
  ClockReadQuestion,
  CoinsQuestion,
  GraphDrawQuestion,
  NumberQuestion,
  OrderQuestion,
  Question,
  Relation,
  Response,
  SelectQuestion,
} from "../engine/types.ts";
import { COINS } from "../engine/topics/measures.ts";
import { ClockFace, Clock, pointerAngle, snap } from "./clock.tsx";
import { BlockGraph, Coin, FigureView, Parts, Pictures } from "./figures.tsx";
import { tallyMarks, tallyWidth } from "./figures2.tsx";

/** A key from the on-screen pad or the keyboard. */
export type Key = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "back";

/** Where the number pad sends its keys: whichever box is waiting for digits. */
export type KeyBus = { current: ((k: Key) => void) | null };

/*
 * Every widget reports its response with a layout effect, not a plain effect: preact defers
 * plain effects to the next frame, and a child who taps the last ring and then "Check" faster
 * than a frame would have the previous answer graded. A layout effect runs with the commit.
 */
interface InputProps<Q> {
  question: Q;
  /** While the animal is answering back, nothing on the card can change. */
  locked: boolean;
  /** The response as it stands, or null while it is not finished enough to check. */
  onChange: (r: Response | null) => void;
  keys: KeyBus;
}

/** Does this question take typed digits? Then the number pad is shown. */
export function usesPad(q: Question): boolean {
  return q.kind === "number" || q.kind === "boxes" || q.kind === "order" || q.kind === "clock-read";
}

const MAX_DIGITS = 4;

function typed(text: string, k: Key): string {
  if (k === "back") return text.slice(0, -1);
  if (text.length >= MAX_DIGITS) return text;
  if (text === "0") return k; // no leading zeros
  return text + k;
}

/** The answer area for one question. A fresh one is mounted per question. */
export function AnswerInput(props: InputProps<Question>) {
  const q = props.question;
  switch (q.kind) {
    case "number":
      return <NumberInput {...props} question={q} />;
    case "boxes":
      return <BoxesInput {...props} question={q} />;
    case "choice":
      return <ChoiceInput {...props} question={q} />;
    case "tally":
      return <TallyInput {...props} question={q} />;
    case "shade":
      return <ShadeInput {...props} question={q} />;
    case "order":
      return <OrderInput {...props} question={q} />;
    case "select":
      return <SelectInput {...props} question={q} />;
    case "coins":
      return <CoinsInput {...props} question={q} />;
    case "clock-read":
      return <ClockReadInput {...props} question={q} />;
    case "clock-draw":
      return <ClockDrawInput {...props} question={q} />;
    case "graph-draw":
      return <GraphDrawInput {...props} question={q} />;
  }
}

/** `14 − [  ] = 6`, or `[  ] marbles`. */
function NumberInput({ question, locked, onChange, keys }: InputProps<NumberQuestion>) {
  const [text, setText] = useState("");
  keys.current = locked ? null : (k) => setText((t) => typed(t, k));
  useLayoutEffect(() => onChange(text === "" ? null : { kind: "number", value: Number(text) }), [text]);
  return (
    <div class="answer">
      {question.figure && <div class="answer__figure">{<FigureView figure={question.figure} />}</div>}
      <div class="sentence">
        {question.before && <span class="sentence__text">{question.before}</span>}
        <span class="box box--focus" data-testid="box">
          {text}
        </span>
        {question.after && <span class="sentence__text">{question.after}</span>}
      </div>
    </div>
  );
}

/** Pick one: `36 [ < ] 63`, or which fraction is shaded. */
function ChoiceInput({ question, locked, onChange }: InputProps<ChoiceQuestion>) {
  const [chosen, setChosen] = useState<string | null>(null);
  useLayoutEffect(() => onChange(chosen === null ? null : { kind: "choice", value: chosen }), [chosen]);
  const sentence = question.before !== undefined;
  return (
    <div class="answer">
      {question.figure && <div class="answer__figure">{<FigureView figure={question.figure} />}</div>}
      {sentence && (
        <div class="sentence">
          <span class="sentence__text">{question.before}</span>
          <span class="box box--focus" data-testid="box">
            {chosen ?? ""}
          </span>
          <span class="sentence__text">{question.after}</span>
        </div>
      )}
      <div class={`chips${sentence ? " chips--symbols" : question.options.every((o) => [...o].length <= 3) ? " chips--fractions" : " chips--words"}`}>
        {question.options.map((o) => (
          <button type="button" class={`chip${chosen === o ? " chip--on" : ""}`} data-testid="option" data-value={o} disabled={locked} onClick={() => setChosen(o)}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Tap in tally marks one at a time; every fifth goes across the four before it. */
function TallyInput({ question, locked, onChange }: InputProps<TallyQuestion>) {
  const [marks, setMarks] = useState(0);
  useLayoutEffect(() => onChange(marks > 0 ? { kind: "tally", marks } : null), [marks]);
  const h = 70;
  const w = Math.max(120, tallyWidth(Math.max(marks, 1), h) + 30);
  return (
    <div class={question.figure ? "answer answer--side" : "answer"}>
      {question.figure && <FigureView figure={question.figure} />}
      <div class="tally-make">
        <svg class="tally tally--make" data-testid="tally-made" data-marks={marks} viewBox={`0 0 ${w} ${h + 20}`} width={w} height={h + 20} role="img" aria-label={`${marks} tally marks`}>
          {tallyMarks(marks, 18, 10, h)}
        </svg>
        <div class="tally-make__buttons">
          <button type="button" class="chip" data-testid="tally-add" disabled={locked || marks >= 40} onClick={() => setMarks((m) => m + 1)}>
            Add a mark
          </button>
          <button type="button" class="chip chip--quiet" data-testid="tally-rub" disabled={locked || marks === 0} onClick={() => setMarks((m) => Math.max(0, m - 1))}>
            Rub one out
          </button>
        </div>
      </div>
    </div>
  );
}

/** Tap the parts of the shape to shade them; tap again to rub one out. */
function ShadeInput({ question, locked, onChange }: InputProps<ShadeQuestion>) {
  const [shaded, setShaded] = useState<number[]>([]);
  useLayoutEffect(() => onChange(shaded.length ? { kind: "shade", parts: [...shaded].sort((a, b) => a - b) } : null), [shaded]);
  const toggle = (i: number): void => {
    if (locked) return;
    setShaded((now) => (now.includes(i) ? now.filter((p) => p !== i) : [...now, i]));
  };
  return (
    <div class="answer">
      <Parts shape={question.shape} parts={question.parts} shaded={shaded} onPart={toggle} size={260} />
      <p class="hint">Tap the parts to shade them. Tap again to rub one out.</p>
    </div>
  );
}

/** A row of boxes, some filled in: tap an empty one to write in it. */
function BoxesInput({ question, locked, onChange, keys }: InputProps<BoxesQuestion>) {
  const blanks = question.cells.flatMap((c, i) => (c === null ? [i] : []));
  const [values, setValues] = useState<Record<number, string>>({});
  const [focus, setFocus] = useState(blanks[0]!);
  keys.current = locked
    ? null
    : (k) =>
        setValues((v) => {
          const next = typed(v[focus] ?? "", k);
          return { ...v, [focus]: next };
        });
  useLayoutEffect(() => {
    const done = blanks.every((i) => (values[i] ?? "") !== "");
    onChange(done ? { kind: "boxes", values: question.cells.map((c, i) => c ?? Number(values[i])) } : null);
  }, [values]);
  return (
    <div class="answer">
      <div class="boxes">
        {question.cells.map((c, i) =>
          c !== null ? (
            <span class="box box--given">{c}</span>
          ) : (
            <button
              type="button"
              class={`box box--blank${focus === i ? " box--focus" : ""}`}
              data-testid="box"
              data-index={i}
              disabled={locked}
              onClick={() => setFocus(i)}
            >
              {values[i] ?? ""}
            </button>
          ),
        )}
      </div>
      {blanks.length > 1 && <p class="hint">Tap a box, then type its number.</p>}
    </div>
  );
}

/**
 * Write the numbers in the boxes, smallest first, as on a printed paper: tap a box and type, or tap
 * one of the numbers above to drop it into the box that is waiting. Rub out with the pad.
 */
function OrderInput({ question, locked, onChange, keys }: InputProps<OrderQuestion>) {
  const n = question.items.length;
  const [slots, setSlots] = useState<string[]>(() => Array(n).fill(""));
  const [focus, setFocus] = useState(0);
  // Updates read the state they apply to: two taps faster than a render must fill two boxes.
  const focusRef = useRef(0);
  const moveTo = (i: number): void => {
    focusRef.current = i;
    setFocus(i);
  };
  keys.current = locked ? null : (k) => setSlots((now) => now.map((s, i) => (i === focusRef.current ? typed(s, k) : s)));
  useLayoutEffect(() => {
    onChange(slots.every((s) => s !== "") ? { kind: "order", values: slots.map(Number) } : null);
  }, [slots]);
  const place = (value: number): void => {
    const target = focusRef.current;
    let next = slots;
    setSlots((now) => {
      if (now.includes(String(value))) return now;
      const at = now[target] === "" ? target : now.indexOf("");
      if (at < 0) return now;
      next = now.map((s, i) => (i === at ? String(value) : s));
      return next;
    });
    // Then wait at the next empty box, so tapping the numbers in order fills the row.
    queueMicrotask(() => {
      const free = next.indexOf("");
      if (free >= 0) moveTo(free);
    });
  };
  return (
    <div class="answer">
      <div class="chips">
        {question.items.map((v) => (
          <button type="button" class="chip" data-testid="chip" data-value={v} disabled={locked || slots.includes(String(v))} onClick={() => place(v)}>
            {v}
          </button>
        ))}
      </div>
      <div class="slots">
        {slots.map((s, i) => (
          <div class="slot">
            <button
              type="button"
              class={`box box--blank${focus === i && !locked ? " box--focus" : ""}`}
              data-testid="slot"
              data-index={i}
              disabled={locked}
              onClick={() => moveTo(i)}
            >
              {s}
            </button>
            <span class="slot__label">{i === 0 ? "smallest" : i === n - 1 ? "largest" : ""}</span>
          </div>
        ))}
      </div>
      <p class="hint">Tap a box and type its number, or tap the numbers above in order.</p>
    </div>
  );
}

/** Tap a number to draw a ring round it. */
function SelectInput({ question, locked, onChange }: InputProps<SelectQuestion>) {
  const [chosen, setChosen] = useState<number[]>([]);
  useLayoutEffect(() => {
    const ok = question.exactly ? chosen.length === question.exactly : chosen.length > 0;
    onChange(ok ? { kind: "select", indices: [...chosen].sort((a, b) => a - b) } : null);
  }, [chosen]);
  const toggle = (i: number): void =>
    setChosen((now) => {
      if (now.includes(i)) return now.filter((c) => c !== i);
      if (question.exactly && now.length >= question.exactly) return [...now.slice(1), i];
      return [...now, i];
    });
  return (
    <div class="answer">
      <div class="ringable">
        {question.items.map((v, i) => (
          <button
            type="button"
            class={`ring${chosen.includes(i) ? " ring--on" : ""}`}
            data-testid="ring"
            data-value={v}
            aria-pressed={chosen.includes(i)}
            disabled={locked}
            onClick={() => toggle(i)}
          >
            {v}
          </button>
        ))}
      </div>
      {question.exactly && <p class="hint">Circle {question.exactly} numbers.</p>}
    </div>
  );
}

/** Tap coins into the purse; tap one in the purse to put it back. */
function CoinsInput({ question, locked, onChange }: InputProps<CoinsQuestion>) {
  const [purse, setPurse] = useState<number[]>([]);
  useLayoutEffect(() => onChange(purse.length === question.count ? { kind: "coins", coins: purse } : null), [purse]);
  return (
    <div class="answer">
      <div class="purse" data-testid="purse">
        {Array.from({ length: question.count }, (_, i) =>
          purse[i] !== undefined ? (
            <button type="button" class="purse__coin" data-testid="purse-coin" disabled={locked} onClick={() => setPurse((now) => now.filter((_, j) => j !== i))}>
              <Coin value={purse[i]!} />
            </button>
          ) : (
            <span class="purse__space" />
          ),
        )}
      </div>
      <div class="tray">
        {COINS.map((c) => (
          <button
            type="button"
            class="tray__coin"
            data-testid="coin"
            data-value={c}
            disabled={locked || purse.length >= question.count}
            onClick={() => setPurse((now) => (now.length >= question.count ? now : [...now, c]))}
          >
            <Coin value={c} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** "half past [ ]": pick the words, type the hour. */
function ClockReadInput({ question, locked, onChange, keys }: InputProps<ClockReadQuestion>) {
  const [relation, setRelation] = useState<Relation | null>(null);
  const [hour, setHour] = useState("");
  keys.current = locked ? null : (k) => setHour((t) => (k !== "back" && t.length >= 2 ? t : typed(t, k)));
  useLayoutEffect(() => {
    const h = Number(hour);
    onChange(relation && hour !== "" && h >= 1 && h <= 12 ? { kind: "clock-read", relation, hour: h } : null);
  }, [relation, hour]);
  const box = (
    <span class="box box--focus" data-testid="box">
      {hour}
    </span>
  );
  return (
    <div class="answer answer--side">
      <Clock h={question.h} m={question.m} size={220} />
      <div class="clock-words">
        <div class="chips chips--words">
          {question.relations.map((r) => (
            <button type="button" class={`chip${relation === r ? " chip--on" : ""}`} data-testid="relation" data-value={r} disabled={locked} onClick={() => setRelation(r)}>
              {r}
            </button>
          ))}
        </div>
        <div class="sentence">
          {relation === "o'clock" ? (
            <>
              {box}
              <span class="sentence__text">o'clock</span>
            </>
          ) : (
            <>
              <span class="sentence__text">{relation ?? "…"}</span>
              {box}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Drag the hands. The long hand clicks to the five-minute marks, the short hand to quarter hours. */
function ClockDrawInput({ question, locked, onChange }: InputProps<ClockDrawQuestion>) {
  const [hands, setHands] = useState({ hour: 0, minute: 0, moved: false });
  const svg = useRef<SVGSVGElement>(null);
  const grabbed = useRef<"hour" | "minute" | null>(null);
  useLayoutEffect(() => {
    onChange(hands.moved ? { kind: "clock-draw", hourAngle: hands.hour, minuteAngle: hands.minute } : null);
  }, [hands]);

  const gap = (a: number, b: number): number => {
    const d = Math.abs(a - b) % 360;
    return Math.min(d, 360 - d);
  };
  const move = (e: PointerEvent): void => {
    if (!grabbed.current || !svg.current) return;
    const { angle } = pointerAngle(svg.current, e);
    const which = grabbed.current;
    setHands((h) => ({ ...h, [which]: snap(angle, which === "minute" ? 30 : 7.5), moved: true }));
  };
  const down = (e: PointerEvent): void => {
    if (locked || !svg.current) return;
    const { angle, radius } = pointerAngle(svg.current, e);
    const toHour = gap(angle, hands.hour);
    const toMinute = gap(angle, hands.minute);
    // The nearer hand by angle; when the two lie together, the long hand is the one grabbed
    // out near the numerals and the short one close to the middle.
    grabbed.current = Math.abs(toHour - toMinute) < 20 ? (radius > 52 ? "minute" : "hour") : toHour < toMinute ? "hour" : "minute";
    svg.current.setPointerCapture?.(e.pointerId);
    move(e);
  };
  const up = (): void => {
    grabbed.current = null;
  };

  return (
    <div class="answer answer--side">
      <div class="draw-clock">
        <ClockFace hourAngle={hands.hour} minuteAngle={hands.minute} size={300} label="drag the hands" svgRef={svg} onPointerDown={down} onPointerMove={move} onPointerUp={up} />
      </div>
      <div class="draw-buttons">
        <p class="hint">Drag the hands, or tap to turn them.</p>
        <HandButtons label="long hand" disabled={locked} onTurn={(by) => setHands((h) => ({ ...h, minute: (h.minute + by * 30 + 360) % 360, moved: true }))} testid="minute" />
        {/* A quarter of an hour a step, as dragging snaps to: quarter past 8 is a quarter of the way to 9. */}
        <HandButtons label="short hand" disabled={locked} onTurn={(by) => setHands((h) => ({ ...h, hour: (h.hour + by * 7.5 + 360) % 360, moved: true }))} testid="hour" />
      </div>
    </div>
  );
}

/** How long a button is held before the hand starts turning by itself, and how fast it then goes. */
export const HOLD_DELAY_MS = 400;
export const HOLD_REPEAT_MS = 110;

/**
 * Turn a hand back or on. A tap is one step; held down, the hand keeps turning, so the short
 * hand can go a long way round without dozens of taps. Keyboard presses arrive as clicks.
 */
function HandButtons({ label, disabled, onTurn, testid }: { label: string; disabled: boolean; onTurn: (by: number) => void; testid: string }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Set while a pointer press is being handled, so the click that follows it is not a second step.
  const pressed = useRef(false);
  const stop = (): void => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  useEffect(() => {
    if (disabled) stop();
  }, [disabled]);
  const button = (by: number, glyph: string, name: string, which: string) => (
    <button
      type="button"
      class="chip chip--small hand-buttons__turn"
      data-testid={`${testid}-${which}`}
      aria-label={`turn the ${label} ${name}`}
      disabled={disabled}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return;
        pressed.current = true;
        onTurn(by);
        stop();
        const repeat = (): void => {
          onTurn(by);
          timer.current = setTimeout(repeat, HOLD_REPEAT_MS);
        };
        timer.current = setTimeout(repeat, HOLD_DELAY_MS);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (pressed.current) pressed.current = false;
        else onTurn(by);
      }}
    >
      {glyph}
    </button>
  );
  return (
    <div class="hand-buttons">
      {button(-1, "↺", "back", "back")}
      <span class="hand-buttons__label">{label}</span>
      {button(1, "↻", "on", "on")}
    </div>
  );
}

/** Count the pictures, then tap the blocks to build each column. */
function GraphDrawInput({ question, locked, onChange }: InputProps<GraphDrawQuestion>) {
  const [counts, setCounts] = useState<number[]>(() => question.categories.map(() => 0));
  const [touched, setTouched] = useState(false);
  useLayoutEffect(() => onChange(touched ? { kind: "graph-draw", counts } : null), [counts, touched]);
  const cell = (column: number, row: number): void => {
    if (locked) return;
    setTouched(true);
    setCounts((now) => now.map((c, i) => (i === column ? (c === row ? row - 1 : row) : c)));
  };
  return (
    <div class="answer answer--side">
      <Pictures categories={question.categories} icons={question.icons} counts={question.counts} />
      <BlockGraph categories={question.categories} icons={question.icons} counts={counts} max={question.max} onCell={cell} plain />
    </div>
  );
}

/** The number pad: big keys for small fingers. */
export function NumberPad({ onKey, disabled }: { onKey: (k: Key) => void; disabled: boolean }) {
  const keys: Key[] = ["7", "8", "9", "4", "5", "6", "1", "2", "3"];
  return (
    <div class="pad" data-testid="pad">
      {keys.map((k) => (
        <button type="button" class="pad__key" data-key={k} disabled={disabled} onClick={() => onKey(k)}>
          {k}
        </button>
      ))}
      <button type="button" class="pad__key pad__key--zero" data-key="0" disabled={disabled} onClick={() => onKey("0")}>
        0
      </button>
      <button type="button" class="pad__key pad__key--back" data-key="back" aria-label="rub out" disabled={disabled} onClick={() => onKey("back")}>
        ⌫
      </button>
    </div>
  );
}
