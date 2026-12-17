import { describe, expect, it } from "vitest";
import { money, numberToWords } from "../../src/engine/util.ts";

describe("numberToWords", () => {
  it.each([
    [0, "zero"], [13, "thirteen"], [40, "forty"], [68, "sixty-eight"], [100, "one hundred"],
    [150, "one hundred and fifty"], [706, "seven hundred and six"], [999, "nine hundred and ninety-nine"],
  ])("%i is %s", (n, words) => expect(numberToWords(n)).toBe(words));
});

describe("money", () => {
  it.each([[26, "26p"], [100, "£1"], [120, "£1.20"], [205, "£2.05"]])("%i is %s", (p, s) => expect(money(p)).toBe(s));
});
