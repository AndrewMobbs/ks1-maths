import { LEVELS, type Level, type Mode } from "../engine/types.ts";

/**
 * What the splash remembers between visits: the animal last played as, and for each animal
 * and each mode the best score and how many rounds were finished. Kept in localStorage —
 * there is no account and no server.
 */
export const PROGRESS_KEY = "ks1-maths.progress.v1";

export interface Record_ {
  best: number;
  of: number;
  plays: number;
}

export interface Progress {
  level: Level;
  scores: Partial<Record<Level, Record<string, Record_>>>;
}

export const modeKey = (mode: Mode): string => (mode.kind === "exam" ? "exam" : mode.topic);

export function emptyProgress(): Progress {
  return { level: "capybara", scores: {} };
}

export function loadProgress(): Progress {
  try {
    const raw = globalThis.localStorage?.getItem(PROGRESS_KEY);
    if (!raw) return emptyProgress();
    const parsed = JSON.parse(raw) as Partial<Progress>;
    const level = LEVELS.includes(parsed.level as Level) ? (parsed.level as Level) : "capybara";
    const scores = parsed.scores && typeof parsed.scores === "object" ? parsed.scores : {};
    return { level, scores };
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(p: Progress): void {
  try {
    globalThis.localStorage?.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    // Private browsing or a full disk: the game still plays, it just forgets.
  }
}

export function recordRound(p: Progress, level: Level, mode: Mode, score: number, of: number): Progress {
  const key = modeKey(mode);
  const mine = { ...(p.scores[level] ?? {}) };
  // A record kept from rounds of another length (the round sizes changed once) cannot be
  // compared with this one: 11 of 12 is not a better score than 10 of 10. Start it afresh.
  const prev = mine[key]?.of === of ? mine[key] : undefined;
  mine[key] = { best: Math.max(prev?.best ?? 0, score), of, plays: (mine[key]?.plays ?? 0) + 1 };
  return { ...p, scores: { ...p.scores, [level]: mine } };
}

export function bestFor(p: Progress, level: Level, mode: Mode): Record_ | undefined {
  return p.scores[level]?.[modeKey(mode)];
}
