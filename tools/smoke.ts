import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";
import puppeteer, { type Browser, type Page } from "puppeteer-core";
import { buildRound } from "../src/engine/paper.ts";
import { rngFromSeed } from "../src/engine/rng.ts";
import { hourAngleOf } from "../src/engine/grade.ts";
import { spoken } from "../src/engine/topics/measures.ts";
import { LEVELS, type Level, type Mode, type Question } from "../src/engine/types.ts";

/**
 * The smoke pass: play the built file in a real browser, answering every question through the
 * widgets a child would use, and check the round ends with the score it should.
 *
 *   node tools/smoke.ts                      # Lightpanda (the default: light on resources)
 *   BROWSER=chromium node tools/smoke.ts     # Chromium headless shell, and screenshots
 *   SHOTS=dir BROWSER=chromium node tools/smoke.ts
 *   ROUNDS=baboon:fractions,buffalo:exam node tools/smoke.ts    # just these rounds
 *
 * Every other question is answered wrong on purpose in one round, so both reactions, the
 * reveal and the "Next" button are exercised. Fails loudly; never skips.
 */
const SEED = 11;
const BROWSER = process.env.BROWSER ?? "lightpanda";
const CHROMIUM = process.env.CHROMIUM ?? "/usr/bin/chromium-headless-shell";
const LIGHTPANDA = process.env.LIGHTPANDA ?? "lightpanda";
const SHOTS = process.env.SHOTS;
// VIEWPORT=1024x700 checks a smaller screen, e.g. a tablet browser with its tabs and address bar showing.
const [vw, vh] = (process.env.VIEWPORT ?? "1024x768").split("x").map(Number) as [number, number];
const VIEWPORT = { width: vw, height: vh };

const errors: string[] = [];
function check(what: string, ok: boolean, detail = ""): void {
  console.log(`  ${ok ? "ok  " : "FAIL"} ${what}${ok || !detail ? "" : ` — ${detail}`}`);
  if (!ok) errors.push(what);
}

async function serve(): Promise<{ url: string; close: () => void }> {
  const html = await readFile(resolve("dist/index.html"));
  const server = createServer((_req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    res.end(html);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, close: () => server.close() };
}

async function launch(): Promise<{ browser: Browser; stop: () => void }> {
  if (BROWSER === "chromium") {
    const browser = await puppeteer.launch({ executablePath: CHROMIUM, headless: true, args: ["--no-sandbox"] });
    return { browser, stop: () => void browser.close() };
  }
  const port = 9300 + Math.floor(Math.random() * 500);
  const proc: ChildProcess = spawn(LIGHTPANDA, ["serve", "--host", "127.0.0.1", "--port", String(port)], { stdio: "ignore" });
  for (let i = 0; i < 50; i++) {
    try {
      const browser = await puppeteer.connect({ browserWSEndpoint: `ws://127.0.0.1:${port}` });
      return { browser, stop: () => { void browser.disconnect(); proc.kill(); } };
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  proc.kill();
  throw new Error(`could not reach lightpanda on port ${port}`);
}

const click = async (page: Page, selector: string): Promise<void> => {
  const ok = await page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return false;
    // SVG elements (the graph's blocks) have no .click(); a dispatched click reaches both.
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    return true;
  }, selector);
  if (!ok) throw new Error(`nothing to click at ${selector}`);
};

const type = async (page: Page, digits: string): Promise<void> => {
  for (const d of digits) await click(page, `.pad__key[data-key="${d}"]`);
};

/** Answer through the widgets. `wrong` nudges the answer so it is marked wrong. */
async function answer(page: Page, q: Question, wrong: boolean): Promise<void> {
  switch (q.kind) {
    case "number":
      await type(page, String(q.answer + (wrong ? 1 : 0)));
      break;
    case "boxes":
      for (const [i, c] of q.cells.entries()) {
        if (c !== null) continue;
        await click(page, `[data-testid="box"][data-index="${i}"]`);
        await type(page, String(q.full[i]! + (wrong ? 1 : 0)));
      }
      break;
    case "choice": {
      const value = wrong ? q.options.find((o) => o !== q.answer)! : q.answer;
      await click(page, `[data-testid="option"][data-value="${value}"]`);
      break;
    }
    case "tally":
      for (let i = 0; i < q.need + (wrong ? 1 : 0); i++) await click(page, '[data-testid="tally-add"]');
      break;
    case "shade": {
      const n = wrong ? (q.need + 1 < q.parts ? q.need + 1 : q.need - 1) : q.need;
      for (let i = 0; i < n; i++) await click(page, `[data-testid="part"][data-index="${i}"]`);
      break;
    }
    case "order": {
      const values = [...q.items].sort((a, b) => a - b);
      if (wrong) values.reverse();
      for (const v of values) await click(page, `[data-testid="chip"][data-value="${v}"]`);
      break;
    }
    case "select": {
      const picks = wrong ? q.items.map((_, i) => i).filter((i) => !q.answer.includes(i)).slice(0, q.exactly ?? 1) : q.answer;
      for (const i of picks) await click(page, `[data-testid="ring"][data-value="${q.items[i]}"]`);
      break;
    }
    case "coins": {
      const coins = wrong ? Array(q.count).fill(1) : q.example;
      for (const c of coins) await click(page, `[data-testid="coin"][data-value="${c}"]`);
      break;
    }
    case "clock-read": {
      const { relation, hour } = spoken(q.h, q.m);
      await click(page, `[data-testid="relation"][data-value="${relation}"]`);
      await type(page, String(wrong ? (hour % 12) + 1 : hour));
      break;
    }
    case "clock-draw": {
      for (let i = 0; i < q.m / 5; i++) await click(page, '[data-testid="minute-on"]');
      // A quarter of an hour (7.5°) a tap: every time asked for is exactly reachable. Wrong is an hour off.
      const steps = hourAngleOf(q.h, q.m) / 7.5 + (wrong ? 4 : 0);
      for (let i = 0; i < steps; i++) await click(page, '[data-testid="hour-on"]');
      if (q.m === 0 && steps === 0) {
        // Twelve o'clock: the hands start there, so turn one away and back to say "I mean it".
        await click(page, '[data-testid="minute-on"]');
        await click(page, '[data-testid="minute-back"]');
      }
      break;
    }
    case "graph-draw":
      for (const [i, c] of q.counts.entries()) {
        const n = wrong ? (c + 1) % (q.max + 1) : c;
        if (n > 0) await click(page, `[data-testid="graph-cell"][data-column="${i}"][data-row="${n}"]`);
      }
      break;
  }
}

/**
 * Wait for something on the page by asking it, every 50ms. Puppeteer's own waitForFunction
 * and waitForSelector lean on browser machinery Lightpanda does not have, so the smoke polls.
 */
async function until(page: Page, what: string, fn: string, timeout = 10_000): Promise<void> {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await page.evaluate(fn)) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`timed out waiting for ${what}`);
}
const present = (sel: string): string => `!!document.querySelector(${JSON.stringify(sel)})`;

const text = (page: Page, sel: string): Promise<string> =>
  page.evaluate((s) => document.querySelector(s)?.textContent?.trim() ?? "", sel);

async function playRound(page: Page, url: string, level: Level, mode: Mode, wrongEvery: number, tag: string): Promise<void> {
  console.log(`${level} · ${mode.kind === "exam" ? "exam" : mode.topic}${wrongEvery ? ` (every ${wrongEvery}th wrong)` : ""}`);
  await page.goto(`${url}?seed=${SEED}`, { waitUntil: "load" });
  await until(page, "the splash", present('[data-testid="level"]'));
  if (SHOTS && tag === "first") await shot(page, "00-splash");
  await click(page, `[data-testid="level"][data-level="${level}"]`);
  await click(page, `[data-testid="mode"][data-mode="${mode.kind === "exam" ? "exam" : mode.topic}"]`);
  const questions = buildRound(mode, level, rngFromSeed(SEED));
  let expected = 0;
  for (const [i, q] of questions.entries()) {
    try {
      await until(page, `question ${i + 1}`, `document.querySelector('[data-testid="count"]')?.textContent?.startsWith("${i + 1} of")`);
    } catch (e) {
      console.log(await page.evaluate(() => document.querySelector('[data-testid="card"]')?.outerHTML.slice(0, 1500)));
      throw e;
    }
    const wrong = wrongEvery > 0 && i % wrongEvery === 1;
    if (!wrong) expected++;
    const kind = await page.evaluate(() => document.querySelector('[data-testid="card"]')?.getAttribute("data-kind"));
    if (kind !== q.kind) check(`question ${i + 1} is the ${q.kind} the seed promised`, false, `got ${kind}`);
    await answer(page, q, wrong);
    if (SHOTS) await shot(page, `${tag}-${String(i + 1).padStart(2, "0")}-${q.topic}-${q.kind}`);
    if (BROWSER === "chromium") await fits(page, `question ${i + 1} (${q.topic} ${q.kind})`);
    try {
      await until(page, "the check button", `document.querySelector('[data-testid="check"]')?.disabled === false`, 3000);
    } catch {
      check(`question ${i + 1} (${q.kind}) can be checked after answering`, false);
      return;
    }
    await click(page, '[data-testid="check"]');
    if (wrong) {
      await until(page, "the reveal", present('[data-testid="reveal"]'));
      if (SHOTS) await shot(page, `${tag}-${String(i + 1).padStart(2, "0")}-reveal`);
      if (BROWSER === "chromium") await fits(page, `question ${i + 1} (${q.topic} ${q.kind}) with its answer shown`);
      await click(page, '[data-testid="next"]');
    }
  }
  await until(page, "the results", present('[data-testid="score"]'));
  const score = await text(page, '[data-testid="score"]');
  check(`the round ends with ${expected} out of ${questions.length}`, score === `${expected} out of ${questions.length}`, score);
  if (SHOTS) {
    await shot(page, `${tag}-results`);
    for (const dot of (await page.$$('[data-testid="page-dot"]')).slice(1)) {
      await dot.click();
      await shot(page, `${tag}-results-${await page.evaluate((d) => d.textContent, dot)}`);
    }
  }
  if (BROWSER === "chromium") {
    const fits = await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight);
    check("the results screen does not scroll", fits);
  }
}

/** Nothing on the play screen is cut off: the card shows all of itself and the big button is on screen. */
async function fits(page: Page, what: string): Promise<void> {
  const over = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="card"]') as HTMLElement | null;
    const go = document.querySelector(".button--go") as HTMLElement | null;
    return {
      card: card ? card.scrollHeight - card.clientHeight : 0,
      go: go ? Math.ceil(go.getBoundingClientRect().bottom - innerHeight) : 0,
    };
  });
  check(`${what} fits ${VIEWPORT.width}x${VIEWPORT.height}`, over.card <= 1 && over.go <= 0, `card over by ${over.card}px, button over by ${over.go}px`);
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS || BROWSER !== "chromium") return;
  await mkdir(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png` as `${string}.png` });
  const fits = await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth);
  if (!fits) check(`${name} fits ${VIEWPORT.width}x${VIEWPORT.height} without scrolling`, false);
}

async function main(): Promise<void> {
  const { url, close } = await serve();
  const { browser, stop } = await launch();
  try {
    const page = await browser.newPage();
    if (BROWSER === "chromium") await page.setViewport(VIEWPORT);
    page.on("pageerror", (e) => check("no page errors", false, String(e)));
    if (!process.env.ROUNDS) await playRound(page, url, "baboon", { kind: "exam" }, 3, "first");
    if (process.env.ROUNDS) {
      // ROUNDS=baboon:fractions,buffalo:place-value — play just these, answering everything right.
      for (const spec of process.env.ROUNDS.split(",")) {
        const [level, topic] = spec.split(":") as [Level, string];
        const mode: Mode = topic === "exam" ? { kind: "exam" } : { kind: "topic", topic: topic as Mode & { kind: "topic" } extends { topic: infer T } ? T : never };
        await playRound(page, url, level, mode, 0, `${level}-${topic}`);
      }
    } else if (process.env.ALL) {
      for (const level of LEVELS) await playRound(page, url, level, { kind: "exam" }, 0, level);
    } else {
      await playRound(page, url, "buffalo", { kind: "topic", topic: "clocks" }, 0, "clocks");
    }
  } finally {
    stop();
    close();
  }
  if (errors.length) {
    console.log(`\n${errors.length} failure(s)`);
    process.exit(1);
  }
  console.log("\nsmoke ok");
}

await main();
