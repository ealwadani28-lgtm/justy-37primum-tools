import { describe, expect, test } from "vitest";
import { allTools, tools } from "./tools";
import { isToolAvailable } from "./tool-availability";

describe("temporary tool availability", () => {
  for (const slug of ["countdown", "counter", "faq", "polls", "before-after", "recipes", "popup", "menu", "team", "charts", "protection", "pricing", "audio", "timeline", "testimonials", "open-hours", "trust-badges", "gdpr", "form-builder", "sentiment-ai", "marketing-automation", "logistics", "projects-kanban", "crm-pipeline", "payments-dashboard", "bloom-analytics"]) {
    test(`${slug} stays out of discovery but keeps its old URL record`, () => {
      expect(isToolAvailable(slug)).toBe(false);
      expect(tools.some((tool) => tool.slug === slug)).toBe(false);
      expect(allTools.some((tool) => tool.slug === slug)).toBe(true);
    });
  }
  test("file tools remain available", () => {
    expect(tools.filter((tool) => tool.category === "أدوات الملفات").map((tool) => tool.slug)).toEqual(["image-compressor", "pdf-merge"]);
  });
  test("unknown tools are not automatically published", () => {
    expect(isToolAvailable("not-yet-verified")).toBe(false);
  });
});