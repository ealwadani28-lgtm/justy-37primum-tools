import { describe, expect, test } from "vitest";
import { splitGroups, layoutImage } from "./pdf-batch";
import { processJson, csvToJson, jsonToCsv, parseCsv, runRegex, replaceRegex, encodeBase64, decodeBase64 } from "./dev-engine";

describe("PDF split", () => {
  test("each page, every N and Arabic-digit groups", () => {
    expect(splitGroups("each", 3, "")).toEqual([[0], [1], [2]]);
    expect(splitGroups("every", 5, "٢")).toEqual([[0, 1], [2, 3], [4]]);
    expect(splitGroups("ranges", 6, "١-٣؛ 5,6")).toEqual([[0, 1, 2], [4, 5]]);
  });
  test("an out-of-range group rejects the whole split", () => {
    expect(() => splitGroups("ranges", 4, "1-2; 3-9")).toThrow();
    expect(() => splitGroups("every", 4, "0")).toThrow();
  });
  test("images keep aspect ratio inside A4 margins", () => {
    const l = layoutImage(2000, 1000, "a4", 20);
    expect(l.pageW).toBeGreaterThan(l.pageH);
    expect(l.width / l.height).toBeCloseTo(2);
    expect(l.x).toBeGreaterThanOrEqual(20);
  });
});
describe("developer tools", () => {
  test("JSON errors report a line", () => {
    const r = processJson('{\n "a": 1,\n "b": }', "pretty");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.line).toBe(3);
    const s = processJson('{"b":1,"a":{"d":2,"c":3}}', "sort");
    expect(s.ok && s.output.indexOf('"a"') < s.output.indexOf('"b"')).toBe(true);
  });
  test("CSV with quotes and newlines round trips", () => {
    const csv = 'name,note,n\n"عيسى، أ","line1\nline2 ""q""",5';
    expect(parseCsv(csv)).toEqual([["name", "note", "n"], ["عيسى، أ", 'line1\nline2 "q"', "5"]]);
    expect(csvToJson(csv, { types: true })).toEqual([{ name: "عيسى، أ", note: 'line1\nline2 "q"', n: 5 }]);
    expect(parseCsv(jsonToCsv(JSON.stringify(csvToJson(csv))))).toEqual(parseCsv(csv));
    expect(jsonToCsv('[{"x":"=CMD()"}]')).toContain("'=CMD()");
  });
  test("regex matches, groups and replace", () => {
    const m = runRegex("(\\d+)-(?<b>\\d+)", "", "a 1-2 b 30-40");
    expect(m.map((x) => x.text)).toEqual(["1-2", "30-40"]);
    expect(m[1]?.named?.b).toBe("40");
    expect(replaceRegex("\\d", "g", "a1b2", "#")).toBe("a#b#");
  });
  test("Base64 handles Arabic UTF-8 and URL-safe input", () => {
    const enc = encodeBase64("مرحبا ✓");
    expect(decodeBase64(enc)).toBe("مرحبا ✓");
    expect(decodeBase64(encodeBase64("??>>", true))).toBe("??>>");
    expect(() => decodeBase64("@@@")).toThrow();
  });
});
