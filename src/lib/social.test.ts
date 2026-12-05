import { describe, expect, test } from "vitest";
import { allTools } from "@/data/tools";
import { getSocialImageUrl, socialImageMeta } from "./social";

describe("social sharing images", () => {
  test("every tool URL has its own absolute HTTPS image", () => {
    for (const tool of allTools) {
      const image = getSocialImageUrl(`tools/${tool.slug}`);
      expect(image).toMatch(/^https:\/\/justlator\.com\/__l5e\/assets-v1\//);
      expect(image.endsWith(`/${tool.slug}.jpg`)).toBe(true);
    }
  });

  test("share tags use the supported 1200 by 630 rendition", () => {
    const tags = socialImageMeta("home", "Justlator Tools");
    expect(tags).toContainEqual({ property: "og:image:width", content: "1200" });
    expect(tags).toContainEqual({ property: "og:image:height", content: "630" });
    expect(tags).toContainEqual({ property: "og:image:type", content: "image/jpeg" });
    expect(tags).toContainEqual({
      name: "twitter:image",
      content: getSocialImageUrl("home"),
    });
  });
});
