import { describe, expect, test } from "vitest";
import { visualRuns, isRtl } from "./vector-text";
describe("editable vector PDF text", () => {
  test("Arabic letters are joined (presentation forms), not left isolated", () => {
    const [run] = visualRuns("سلام");
    expect(run?.arabic).toBe(true);
    expect([...(run?.text ?? "")].every((c) => (c.codePointAt(0) ?? 0) >= 0xfe70)).toBe(true);
  });
  test("mixed Arabic and English keeps the English word readable left-to-right", () => {
    const runs = visualRuns("مرحبا PDF");
    expect(isRtl("مرحبا PDF")).toBe(true);
    expect(runs.map((r) => r.arabic)).toEqual([false, true]);
    expect(runs[0]?.text.trim()).toBe("PDF");
  });
  test("plain English stays in reading order", () => {
    expect(visualRuns("Hello world").map((r) => r.text).join("")).toBe("Hello world");
  });
});
