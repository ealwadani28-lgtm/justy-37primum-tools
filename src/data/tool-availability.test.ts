import { describe, expect, test } from "vitest";
import { allTools, tools } from "./tools";
import { isToolAvailable } from "./tool-availability";

describe("working tool availability", () => {
  for (const slug of ["countdown", "counter", "faq", "polls", "before-after", "recipes", "popup", "menu", "team", "charts", "protection", "pricing", "audio", "timeline", "testimonials", "open-hours", "trust-badges", "gdpr", "form-builder", "sentiment-ai", "marketing-automation", "logistics", "projects-kanban", "crm-pipeline", "payments-dashboard", "bloom-analytics"]) {
    test(`${slug} has been restored without losing its old URL`, () => {
      expect(isToolAvailable(slug)).toBe(true);
      expect(tools.some((tool) => tool.slug === slug)).toBe(true);
      expect(allTools.some((tool) => tool.slug === slug)).toBe(true);
    });
  }
  test("file tools remain available", () => {
    expect(tools.filter((tool) => tool.category === "أدوات الملفات").map((tool) => tool.slug)).toEqual(["pdf-editor", "pdf-text-editor", "pdf-compress", "pdf-split", "images-to-pdf", "office-to-pdf", "image-compressor", "pdf-merge"]);
  });
  test("unknown tools are not automatically published", () => {
    expect(isToolAvailable("not-yet-verified")).toBe(false);
  });
});