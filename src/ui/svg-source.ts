/**
 * What may come out of an artists' file, and what may not.
 *
 * Both bundlers and the app use these: `build.ts` runs them before an avatar is inlined into
 * the single-file artifact, and `src/ui/avatar-art.ts` runs them again on whatever its import
 * handed it (applying them twice is harmless — that is what makes the app and the tests read
 * identical text). The artists ship a picture and a program in one file; only the picture is
 * allowed to travel, because the game animates the animals with the port in
 * `avatar-runtime.ts`, held against the delivered file by `test/build/avatar-parity.test.ts`.
 */

/** What may never appear in markup that is handed to the page, however trusted its source. */
const FORBIDDEN: readonly { re: RegExp; why: string }[] = [
  { re: /<script/i, why: "a <script> element" },
  { re: /<(iframe|object|embed)/i, why: "an embedded document (iframe, object or embed)" },
  { re: /\son[a-z]+\s*=/i, why: "an event handler attribute" },
  { re: /javascript:/i, why: "a javascript: URL" },
];

/**
 * The delivered file, minus everything that is not its picture: the XML prologue (which is not
 * valid in the middle of an HTML document), the artists' notes, and their `<script>`.
 */
export function stripScript(raw: string): string {
  return raw
    .replace(/<\?xml[^>]*?>\s*/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script[\s\S]*?<\/script>/g, "");
}

/**
 * The one gate between a file on disk and the live DOM.
 *
 * The art is committed in this repo, so this is not a defence against an attacker typing
 * anything — the app has no input at all. It answers a quieter question: what is allowed to
 * ride into the page inside an avatar? A re-export from the artists, or an edit by anyone, is
 * checked here rather than read charitably, and the build fails with a reason instead of
 * shipping an element the game never meant to run.
 */
export function vetted(markup: string): string {
  for (const { re, why } of FORBIDDEN) {
    if (re.test(markup)) throw new Error(`avatar markup carries ${why}, which does not belong in the page`);
  }
  return markup;
}
