/**
 * The artists' files, imported as text.
 *
 * `?raw` is how Vite (and so vitest) hands a file over as its contents rather than as a URL;
 * `build.ts` teaches esbuild the same specifier so the app and the tests read identical bytes.
 */
declare module "*.svg?raw" {
  const text: string;
  export default text;
}
