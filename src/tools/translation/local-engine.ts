export type TranslationLanguage = "ar" | "en";
export type TranslationRequest = { text: string; source: TranslationLanguage; target: TranslationLanguage };
export type TranslationEvent =
  | { type: "status"; message: string }
  | { type: "progress"; value: number }
  | { type: "partial"; text: string }
  | { type: "complete"; text: string }
  | { type: "error"; message: string };

export const LOCAL_MODELS = {
  ar: "Xenova/opus-mt-en-ar",
  en: "Xenova/opus-mt-ar-en",
} as const;

// Short chunks avoid the model's input-token truncation. Whitespace is kept
// separately so paragraphs survive export without being silently omitted.
export function splitTranslationText(text: string): string[] {
  return text.split(/(\s*\n\s*)/u).filter(Boolean).flatMap((part) => {
    if (!part.trim()) return [part];
    const words = part.match(/\S+\s*/gu) ?? [];
    const chunks: string[] = [];
    let chunk = "";
    for (const word of words) {
      if (word.length > 300) throw new Error("هناك كلمة أو رابط طويل جداً؛ افصله قبل الترجمة.");
      if (chunk.length + word.length > 300 && chunk) {
        chunks.push(chunk.trim());
        chunk = "";
      }
      chunk += word;
    }
    if (chunk.trim()) chunks.push(chunk.trim());
    return chunks;
  });
}

/** Dominant script of the text: the model direction must follow what the user actually pasted. */
export function detectLanguage(text: string): TranslationLanguage | null {
  const ar = (text.match(/[\u0600-\u06ff]/gu) ?? []).length, en = (text.match(/[A-Za-z]/g) ?? []).length;
  if (!ar && !en) return null;
  return ar >= en ? "ar" : "en";
}

export function validateTranslation(request: TranslationRequest) {
  if (!request.text.trim()) throw new Error("اكتب أو الصق النص المراد ترجمته.");
  if (request.source === request.target) throw new Error("اختر لغتين مختلفتين.");
  if (request.text.length > 10000) throw new Error("قسّم النص إلى أجزاء أقصر قبل الترجمة.");
  if (!(request.source === "ar" || request.source === "en") || !(request.target === "ar" || request.target === "en")) {
    throw new Error("الترجمة المحلية متاحة بين العربية والإنجليزية.");
  }
  const detected = detectLanguage(request.text);
  if (detected && detected !== request.source) throw new Error(detected === "en" ? "النص إنجليزي؛ اختر «من الإنجليزية»." : "النص عربي؛ اختر «من العربية».");
  return splitTranslationText(request.text);
}