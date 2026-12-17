import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build as esbuild, type PluginBuild } from "esbuild";
import { stripScript, vetted } from "./src/ui/svg-source.ts";

const ENTRY = "src/ui/app.tsx";
const CSS_ENTRY = "src/ui/styles/app.css";
const OUTPUT = "dist/index.html";

/**
 * Teach esbuild the `?raw` suffix vitest already understands, so the avatars' SVG text rides
 * inside the one HTML file. Only the picture is inlined — the artists' own script is stripped,
 * and the game animates the animals with `src/ui/avatar-runtime.ts` (carried over from the
 * clockface game).
 */
export const rawSvg = {
  name: "raw-svg",
  setup(b: PluginBuild): void {
    b.onResolve({ filter: /\.svg\?raw$/ }, (a) => ({ path: resolve(a.resolveDir, a.path.slice(0, -"?raw".length)) }));
    b.onLoad({ filter: /\.svg$/ }, async (a) => ({
      contents: vetted(stripScript(await readFile(a.path, "utf8"))),
      loader: "text",
    }));
  },
};

async function build(): Promise<void> {
  const [js, css] = await Promise.all([
    esbuild({
      entryPoints: [ENTRY],
      bundle: true,
      format: "iife",
      platform: "browser",
      minify: true,
      jsx: "automatic",
      jsxImportSource: "preact",
      target: "es2022",
      plugins: [rawSvg],
      write: false,
    }),
    esbuild({ entryPoints: [CSS_ENTRY], bundle: true, minify: true, write: false }),
  ]);
  const html = renderHtml(css.outputFiles[0]!.text, js.outputFiles[0]!.text);
  await mkdir(resolve("dist"), { recursive: true });
  await writeFile(resolve(OUTPUT), html, "utf8");
  console.log(`${OUTPUT}: ${(Buffer.byteLength(html) / 1024).toFixed(1)} KB`);
}

/** One file, no external requests: it works over file:// and offline on a tablet. */
export function renderHtml(css: string, js: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Maths practice</title>
<style>${escapeCloser(css, "style")}</style>
</head>
<body>
<main id="root" data-testid="app"></main>
<script>${escapeCloser(js, "script")}</script>
</body>
</html>
`;
}

/** `</script` inside the inlined text must not close the element it sits in. */
function escapeCloser(text: string, tag: string): string {
  return text.replace(new RegExp(`</${tag}`, "gi"), `<\\/${tag}`);
}

if (resolve(process.argv[1] ?? "") === import.meta.filename) {
  await build();
}
