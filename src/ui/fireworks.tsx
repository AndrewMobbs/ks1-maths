import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";

/** How long the whole celebration stays up, fade in to fade out. */
export const FIREWORKS_MS = 4200;
const FADE_OUT_MS = 450;
/** Shells go up in this window, so the last of them has burst and mostly faded by the end. */
const LAUNCH_WINDOW_MS = 2500;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * The full-marks celebration: the round is dimmed, fireworks go up over it, and "Well Done!"
 * sits in the middle. Nothing is scripted — every show is dealt fresh from eight kinds of burst,
 * with its own colours, places and timing, so no two are the same. Deliberately not seeded from
 * the paper's `?seed=`: that is there to reproduce the questions, not the party.
 *
 * With motion turned down there are no fireworks, only the words on the dimmed screen.
 */
export function Fireworks({ children }: { children?: ComponentChildren } = {}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el || globalThis.matchMedia?.(REDUCED_MOTION).matches) return;
    const ctx = el.getContext?.("2d");
    if (!ctx || typeof requestAnimationFrame !== "function") return;
    const show = new Show(el, ctx);
    return () => show.stop();
  }, []);

  return (
    <div class="fireworks" data-testid="fireworks" style={{ "--fw-total": `${FIREWORKS_MS}ms`, "--fw-out": `${FADE_OUT_MS}ms` }}>
      <canvas class="fireworks__sky" ref={canvas} aria-hidden="true" />
      <div class="fireworks__middle">
        {children}
        <p class="fireworks__words" role="status">
          {[..."Well Done!"].map((c, i) => (
            <span class="fireworks__letter" style={{ "--i": i }}>
              {c === " " ? "\u00a0" : c}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// The show

const PALETTE = ["#ff4d6d", "#ffd23f", "#3bceac", "#4cc9f0", "#b388ff", "#ff8c42", "#7bf1a8", "#ff70d6", "#ffffff"];
const GOLD = ["#ffd166", "#ffc145", "#ffe29a"];

type Effect = "peony" | "ring" | "willow" | "crossette" | "heart" | "star" | "glitter" | "palm";
const EFFECTS: Effect[] = ["peony", "ring", "willow", "crossette", "heart", "star", "glitter", "palm"];

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds lived, and seconds it gets. */
  age: number;
  life: number;
  color: string;
  width: number;
  /** Air resistance, per second; and how hard it falls, as a share of full gravity. */
  drag: number;
  fall: number;
  /** Earlier positions, newest last: drawn as the streak behind it. */
  trail: number[];
  trailLength: number;
  twinkle?: boolean;
  /** A crossette star: at this age it breaks into four. */
  splitAt?: number;
  /** A palm arm: it sheds little sparks as it goes. */
  shed?: boolean;
}

interface Rocket {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  age: number;
  flight: number;
  effect: Effect;
}

interface Flash {
  x: number;
  y: number;
  age: number;
  radius: number;
  color: string;
}

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!;

class Show {
  private sparks: Spark[] = [];
  private rockets: Rocket[] = [];
  private flashes: Flash[] = [];
  /** Launches still to come, in ms from the start, with the burst each will make. */
  private plan: { at: number; effect: Effect; x: number; y: number }[];
  private frame = 0;
  private last = 0;
  private elapsed = 0;
  private width = 0;
  private height = 0;
  /** Everything is sized for a 768px-tall screen and scaled from there. */
  private scale = 1;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly ctx: CanvasRenderingContext2D,
  ) {
    this.resize();
    this.plan = this.deal();
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
  }

  private resize(): void {
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    this.width = this.canvas.clientWidth || globalThis.innerWidth || 1024;
    this.height = this.canvas.clientHeight || globalThis.innerHeight || 768;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.scale = Math.min(this.width / 1024, this.height / 768) || 1;
  }

  /**
   * A fresh programme: every kind once in a shuffled order so the eight all get a turn, then a
   * few more at random; the odd pair goes up together. Bursts keep to the left and right of the
   * words and above them, mostly, so the middle stays readable.
   */
  private deal(): { at: number; effect: Effect; x: number; y: number }[] {
    const order = [...EFFECTS].sort(() => Math.random() - 0.5);
    const extra = Math.floor(rand(2, 5));
    for (let i = 0; i < extra; i++) order.push(pick(EFFECTS));
    const step = LAUNCH_WINDOW_MS / order.length;
    let side = Math.random() < 0.5 ? -1 : 1;
    return order.map((effect, i) => {
      side = Math.random() < 0.75 ? -side : side;
      const together = i > 0 && Math.random() < 0.2;
      const at = Math.max(0, (together ? i - 1 : i) * step + rand(-step * 0.3, step * 0.3));
      const x = this.width / 2 + side * rand(0.12, 0.4) * this.width;
      const y = rand(0.14, 0.46) * this.height;
      return { at, effect, x, y };
    });
  }

  private tick(now: number): void {
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.05) : 1 / 60;
    this.last = now;
    this.elapsed += dt * 1000;

    while (this.plan.length && this.plan[0]!.at <= this.elapsed) {
      const { effect, x, y } = this.plan.shift()!;
      this.rockets.push({
        x0: x + rand(-40, 40) * this.scale,
        y0: this.height + 10,
        x1: x,
        y1: y,
        age: 0,
        flight: rand(0.55, 0.8),
        effect,
      });
    }

    this.step(dt);
    this.draw();
    if (this.elapsed < FIREWORKS_MS) this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  private step(dt: number): void {
    const g = 140 * this.scale;

    this.rockets = this.rockets.filter((r) => {
      r.age += dt;
      const p = Math.min(r.age / r.flight, 1);
      const e = 1 - (1 - p) * (1 - p);
      const x = r.x0 + (r.x1 - r.x0) * e;
      const y = r.y0 + (r.y1 - r.y0) * e;
      // The rising rocket drips a few dim sparks.
      if (Math.random() < 0.7) this.sparks.push(this.spark(x, y, rand(-20, 20), rand(10, 60), { life: rand(0.25, 0.5), color: "#ffd9a0", width: 1.5, trailLength: 2 }));
      if (p < 1) return true;
      this.burst(r.effect, r.x1, r.y1);
      return false;
    });

    const born: Spark[] = [];
    this.sparks = this.sparks.filter((s) => {
      s.age += dt;
      if (s.age >= s.life) return false;
      const k = Math.exp(-s.drag * dt);
      s.vx *= k;
      s.vy = s.vy * k + g * s.fall * dt;
      s.trail.push(s.x, s.y);
      if (s.trail.length > s.trailLength * 2) s.trail.splice(0, 2);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.shed && Math.random() < 0.5) born.push(this.spark(s.x, s.y, rand(-25, 25), rand(-10, 30), { life: rand(0.3, 0.6), color: s.color, width: 1.2, trailLength: 1, twinkle: true }));
      if (s.splitAt !== undefined && s.age >= s.splitAt) {
        const speed = Math.hypot(s.vx, s.vy) * 0.9 + 60 * this.scale;
        const turn = Math.atan2(s.vy, s.vx) + Math.PI / 4;
        for (let i = 0; i < 4; i++) {
          const a = turn + (i * Math.PI) / 2;
          born.push(this.spark(s.x, s.y, Math.cos(a) * speed, Math.sin(a) * speed, { life: rand(0.5, 0.75), color: s.color, width: 2, trailLength: 5, drag: 2.2 }));
        }
        return false;
      }
      return true;
    });
    this.sparks.push(...born);

    this.flashes = this.flashes.filter((f) => (f.age += dt) < 0.25);
  }

  private spark(
    x: number,
    y: number,
    vx: number,
    vy: number,
    o: Partial<Spark> & Pick<Spark, "life" | "color">,
  ): Spark {
    return { x, y, vx, vy, age: 0, width: 2.5, drag: 1.6, fall: 1, trail: [], trailLength: 4, ...o, life: o.life };
  }

  /** Fire `n` sparks along unit directions `dir(i)`, each at `speed(i)` px/s. */
  private radial(
    n: number,
    x: number,
    y: number,
    dir: (i: number) => [number, number],
    speed: (i: number) => number,
    o: (i: number) => Partial<Spark> & Pick<Spark, "life" | "color">,
  ): void {
    for (let i = 0; i < n; i++) {
      const [dx, dy] = dir(i);
      const v = speed(i) * this.scale * 1.25;
      this.sparks.push(this.spark(x, y, dx * v, dy * v, o(i)));
    }
  }

  private burst(effect: Effect, x: number, y: number): void {
    const c1 = pick(PALETTE);
    const c2 = Math.random() < 0.5 ? c1 : pick(PALETTE);
    const two = (i: number): string => (i % 2 ? c1 : c2);
    const round = (n: number) => (i: number): [number, number] => {
      const a = (i / n) * Math.PI * 2 + rand(-0.08, 0.08);
      return [Math.cos(a), Math.sin(a)];
    };
    this.flashes.push({ x, y, age: 0, radius: rand(60, 110) * this.scale, color: c1 });

    switch (effect) {
      // A full ball of colour: the classic chrysanthemum.
      case "peony": {
        const n = Math.floor(rand(70, 95));
        this.radial(n, x, y, round(n), () => rand(140, 300), (i) => ({ life: rand(1.1, 1.6), color: two(i) }));
        break;
      }
      // One clean ring, tipped at a random angle so it reads as a hoop seen from the side.
      case "ring": {
        const n = 48;
        const tilt = rand(0, Math.PI);
        const squash = rand(0.35, 1);
        this.radial(
          n,
          x,
          y,
          (i) => {
            const a = (i / n) * Math.PI * 2;
            const ux = Math.cos(a);
            const uy = Math.sin(a) * squash;
            return [ux * Math.cos(tilt) - uy * Math.sin(tilt), ux * Math.sin(tilt) + uy * Math.cos(tilt)];
          },
          () => 260,
          () => ({ life: rand(1.1, 1.4), color: c1, drag: 1.9, fall: 0.7 }),
        );
        if (Math.random() < 0.5) this.radial(20, x, y, round(20), () => rand(40, 90), () => ({ life: 1, color: c2 === c1 ? "#fff" : c2 }));
        break;
      }
      // Slow golden strands that droop like a willow tree.
      case "willow": {
        const n = 60;
        this.radial(n, x, y, round(n), () => rand(110, 200), () => ({ life: rand(2, 2.6), color: pick(GOLD), width: 1.8, drag: 1.4, fall: 0.45, trailLength: 14 }));
        break;
      }
      // A dozen stars that each break into a cross.
      case "crossette": {
        const n = Math.floor(rand(9, 13));
        this.radial(n, x, y, round(n), () => rand(200, 260), (i) => ({ life: 2, color: two(i), width: 3, trailLength: 6, drag: 1.2, splitAt: rand(0.45, 0.6) }));
        break;
      }
      // A heart, the right way up.
      case "heart": {
        const n = 60;
        const size = rand(10, 13);
        this.radial(
          n,
          x,
          y,
          (i) => {
            const t = (i / n) * Math.PI * 2;
            const hx = 16 * Math.sin(t) ** 3;
            const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
            return [hx / 16, hy / 16];
          },
          () => size * 22,
          () => ({ life: rand(1.2, 1.5), color: pick(["#ff4d6d", "#ff70d6", "#ff8fab"]), drag: 1.9, fall: 0.35 }),
        );
        break;
      }
      // A five-pointed star.
      case "star": {
        const points = 5;
        const perEdge = 9;
        const n = points * 2 * perEdge;
        const spin = rand(0, Math.PI * 2);
        const corner = (k: number): [number, number] => {
          const a = spin - Math.PI / 2 + (k * Math.PI) / points;
          const r = k % 2 ? 0.42 : 1;
          return [Math.cos(a) * r, Math.sin(a) * r];
        };
        this.radial(
          n,
          x,
          y,
          (i) => {
            const k = Math.floor(i / perEdge);
            const f = (i % perEdge) / perEdge;
            const [ax, ay] = corner(k);
            const [bx, by] = corner(k + 1);
            return [ax + (bx - ax) * f, ay + (by - ay) * f];
          },
          () => 270,
          () => ({ life: rand(1.2, 1.5), color: c1, drag: 1.9, fall: 0.35 }),
        );
        break;
      }
      // Silver glitter that twinkles on and off as it falls.
      case "glitter": {
        const n = 80;
        this.radial(n, x, y, round(n), () => rand(60, 260), () => ({ life: rand(1.3, 1.9), color: pick(["#ffffff", "#e8f0ff", "#fff3c4"]), width: 2, twinkle: true, trailLength: 2, fall: 0.8 }));
        break;
      }
      // A few heavy arms with long tails, shedding sparks, like a palm tree.
      case "palm": {
        const n = Math.floor(rand(6, 9));
        this.radial(n, x, y, round(n), () => rand(230, 280), () => ({ life: rand(1.4, 1.7), color: pick(GOLD), width: 4, trailLength: 16, drag: 1.3, fall: 0.8, shed: true }));
        this.radial(16, x, y, round(16), () => rand(30, 70), () => ({ life: 0.8, color: c1 }));
        break;
      }
    }
  }

  private draw(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    for (const f of this.flashes) {
      const a = 1 - f.age / 0.25;
      const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
      glow.addColorStop(0, f.color);
      glow.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.45 * a;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const r of this.rockets) {
      const p = Math.min(r.age / r.flight, 1);
      const e = 1 - (1 - p) * (1 - p);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff6d8";
      ctx.beginPath();
      ctx.arc(r.x0 + (r.x1 - r.x0) * e, r.y0 + (r.y1 - r.y0) * e, 3 * Math.max(this.scale, 0.7), 0, Math.PI * 2);
      ctx.fill();
    }

    for (const s of this.sparks) {
      const left = 1 - s.age / s.life;
      let alpha = Math.min(1, left * 2.2);
      if (s.twinkle && Math.random() < 0.45) alpha *= 0.15;
      if (alpha <= 0.01) continue;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width * Math.max(this.scale, 0.7) * (0.5 + 0.5 * left);
      ctx.beginPath();
      const t = s.trail;
      if (t.length >= 2) {
        ctx.moveTo(t[0]!, t[1]!);
        for (let i = 2; i < t.length; i += 2) ctx.lineTo(t[i]!, t[i + 1]!);
      } else ctx.moveTo(s.x - 0.1, s.y);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}
