import { describe, expect, test } from "vitest";
import { detectLanguage, LOCAL_MODELS, splitTranslationText, validateTranslation } from "./local-engine";

describe("private local translation", () => {
  test("Arabic input selects an Arabic-to-English local model", () => {
    expect(LOCAL_MODELS.en).toBe("Xenova/opus-mt-ar-en");
    expect(LOCAL_MODELS.ar).toBe("Xenova/opus-mt-en-ar");
  });
  test("pasted text is accepted without any document", () => {
    expect(validateTranslation({ text: "Hello, how are you?", source: "en", target: "ar" })).toEqual(["Hello, how are you?"]);
  });
  test("every word of a long pasted text survives chunking", () => {
    const text = Array.from({ length: 300 }, (_, i) => `word${i}`).join(" ") + "\n\nFinal paragraph.";
    const chunks = splitTranslationText(text);
    expect(chunks.every(chunk => chunk.length <= 300)).toBe(true);
    expect(chunks.join(" ").split(/\s+/u).filter(Boolean)).toEqual(text.split(/\s+/u));
    expect(chunks).toContain("\n\n");
  });
  test("English text is detected so it is never fed to the Arabic model", () => {
    expect(detectLanguage("A bitter conflict is brewing (alluding to Manshim).")).toBe("en");
    expect(detectLanguage("صراع مرير بينهم")).toBe("ar");
    expect(() => validateTranslation({ text: "A bitter conflict", source: "ar", target: "en" })).toThrow();
  });
  test("same-language input cannot return a pretend translation", () => {
    expect(() => validateTranslation({ text: "مرحباً", source: "ar", target: "ar" })).toThrow();
  });
});