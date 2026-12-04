import { env, pipeline } from "@huggingface/transformers";
import type { TranslationPipeline } from "@huggingface/transformers";
import { LOCAL_MODELS, validateTranslation } from "./local-engine";
import type { TranslationEvent, TranslationLanguage, TranslationRequest } from "./local-engine";

env.allowLocalModels = false;
env.useBrowserCache = true;
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.proxy = false;
}
let current: { target: TranslationLanguage; engine: TranslationPipeline } | undefined;
let busy = false;
const send = (event: TranslationEvent) => self.postMessage(event);

self.onmessage = async (event: MessageEvent<TranslationRequest>) => {
  if (busy) return;
  busy = true;
  try {
    const { text, source, target } = event.data;
    const chunks = validateTranslation({ text, source, target });
    if (current?.target !== target) {
      await current?.engine.dispose();
      current = undefined;
      send({ type: "status", message: "تجهيز حزمة اللغة على جهازك؛ أول استخدام يتطلب تنزيلها وقد يستغرق عدة دقائق." });
      const engine = await pipeline("translation", LOCAL_MODELS[target], {
        device: "wasm",
        dtype: "q8",
        progress_callback: (progress) => {
          if (progress.status === "progress_total") send({ type: "progress", value: progress.progress });
        },
      });
      current = { target, engine };
    }
    let result = "";
    let previousWasText = false;
    for (const [index, chunk] of chunks.entries()) {
      if (!chunk.trim()) {
        result += chunk;
        previousWasText = false;
      } else {
        send({ type: "status", message: `ترجمة الجزء ${index + 1} من ${chunks.length} محلياً…` });
        const output = await current.engine(chunk, { max_new_tokens: 256 });
        const translated = output[0]?.translation_text?.trim();
        if (!translated) throw new Error("لم ينتج المحرك ترجمة لهذا الجزء؛ النص الأصلي محفوظ لإعادة المحاولة.");
        result += (previousWasText ? " " : "") + translated;
        previousWasText = true;
        send({ type: "partial", text: result });
      }
    }
    send({ type: "complete", text: result });
  } catch (error) {
    send({ type: "error", message: error instanceof Error && /اكتب|اختر|النص|قسّم|متاحة|طويل|محفوظ/u.test(error.message)
      ? error.message
      : "تعذّر تجهيز أو تشغيل حزمة الترجمة. تحقق من الاتصال والمساحة المتاحة، ثم حاول مجدداً؛ لم يُرسل نصك أو ملفك لأي خدمة ترجمة." });
  } finally { busy = false; }
};