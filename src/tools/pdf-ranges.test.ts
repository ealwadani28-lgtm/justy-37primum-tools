import { expect, test } from "vitest";
import { parseRanges } from "./pdf-ranges";

test("Arabic page selection ١-٣، ٥ copies exactly those pages", () => {
  expect(parseRanges("١-٣، ٥", 5)).toEqual([0, 1, 2, 4]);
});
test("invalid selections never silently drop pages", () => {
  for (const selection of ["1-8", "0", "2-1", "1,wrong", "", "99999999999999999"]) {
    expect(() => parseRanges(selection, 5)).toThrow();
  }
});