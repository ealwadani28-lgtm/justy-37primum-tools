import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Check, Copy, Download, FileText, Languages, Loader2, ShieldCheck, Square, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { arNumber, toArabicDigits } from "@/lib/utils";
import { detectLanguage, validateTranslation } from "./translation/local-engine";
import type { TranslationEvent, TranslationLanguage } from "./translation/local-engine";

export function Translator({ initialSource = "en" }: { initialSource?: TranslationLanguage }) {
  const [text, setText] = useState("");
  const [source, setSource] = useState<TranslationLanguage>(initialSource);
  const target = source === "ar" ? "en" : "ar";
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [complete, setComplete] = useState(false);
  const worker = useRef<Worker | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);

  function resetOutput() { setResult(""); setError(""); setStatus(""); setCopied(false); setComplete(false); }
  async function run() {
    try {
      validateTranslation({ text, source, target });
      resetOutput(); setLoading(true); setProgress(null); setStatus("تجهيز محرك الترجمة المحلي…");
      if (!worker.current) {
        worker.current = new Worker(new URL("./translation/translation.worker.ts", import.meta.url), { type: "module" });
        worker.current.onmessage = (event: MessageEvent<TranslationEvent>) => {
          const data = event.data;
          if (data.type === "status") setStatus(toArabicDigits(data.message));
          if (data.type === "progress") setProgress(Math.round(data.value));
          if (data.type === "partial") setResult(data.text);
          if (data.type === "complete") { setResult(data.text); setLoading(false); setComplete(true); setStatus("اكتملت الترجمة على جهازك."); setProgress(null); }
          if (data.type === "error") { setError(data.message); setLoading(false); setProgress(null); setStatus(""); }
        };
        worker.current.onerror = () => { setError("تعذّر تشغيل المحرك على هذا المتصفح. جرّب إصداراً حديثاً من Chrome أو Edge أو Firefox."); setLoading(false); worker.current?.terminate(); worker.current = null; };
      }
      worker.current.postMessage({ text, source, target });
    } catch (err) { setError(err instanceof Error ? err.message : "تعذّرت الترجمة."); setLoading(false); }
  }
  function stop() { worker.current?.terminate(); worker.current = null; setLoading(false); setProgress(null); setStatus("توقفت الترجمة؛ الناتج الظاهر غير مكتمل."); }
  async function copy() {
    try { await navigator.clipboard.writeText(result); setCopied(true); }
    catch { setError("لم يسمح المتصفح بالنسخ؛ يمكنك تحديد الترجمة ونسخها مباشرة."); }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([result], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "justlator-translation.txt"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function readFile(file: File | undefined) {
    if (!file) return;
    try {
      if (!file.name.toLowerCase().endsWith(".txt")) throw new Error("اختر ملف TXT نصياً؛ ملفات PDF والمستندات غير مدعومة هنا.");
      if (file.size > 40000) throw new Error("الملف طويل جداً؛ الصق جزءاً من النص بدلاً منه.");
      const value = await file.text();
      if (value.length > 10000) throw new Error("الملف يتجاوز الحد؛ الصق جزءاً من النص بدلاً منه.");
      resetOutput(); setText(value); { const lang = detectLanguage(value); if (lang) setSource(lang); }
    } catch (err) { setError(err instanceof Error ? err.message : "تعذّرت قراءة الملف."); }
    if (fileInput.current) fileInput.current.value = "";
  }

  return <div className="space-y-5">
    <div className="flex items-start gap-3 border-b border-border pb-4">
      <ShieldCheck className="text-primary shrink-0 mt-1" aria-hidden />
      <p className="text-sm text-muted-foreground leading-relaxed">نصك وملفك يبقيان داخل متصفحك ولا يُرفعان. يُنزَّل محرك اللغة أول مرة فقط؛ الترجمة نفسها تتم على جهازك، ولا نحفظ النصوص في الموقع.</p>
    </div>
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <div className="flex gap-3 items-center">
        <label htmlFor="source-language" className="text-sm">من</label>
        <select id="source-language" className="bg-input border border-border rounded-lg px-3 py-2" value={source} disabled={loading} onChange={e => { if(e.target.value === "ar" || e.target.value === "en") { setSource(e.target.value); resetOutput(); } }}>
          <option value="en">الإنجليزية</option><option value="ar">العربية</option>
        </select>
        <Button variant="ghost" size="icon" title="تبديل اللغتين" aria-label="تبديل اللغتين" disabled={loading} onClick={() => { setSource(target); if (complete) setText(result); resetOutput(); }}><ArrowLeftRight className="size-4" /></Button>
        <span className="text-sm">إلى <strong>{target === "ar" ? "العربية" : "الإنجليزية"}</strong></span>
      </div>
      <div className="flex gap-1">
        <input ref={fileInput} type="file" accept=".txt,text/plain" className="hidden" onChange={e => void readFile(e.target.files?.[0])} />
        <Button variant="ghost" size="sm" disabled={loading} onClick={() => fileInput.current?.click()}><FileText className="size-4" />فتح TXT اختياري</Button>
        <Button variant="ghost" size="icon" title="مسح النص والترجمة" aria-label="مسح النص والترجمة" disabled={loading || !text} onClick={() => { setText(""); resetOutput(); }}><Trash2 className="size-4" /></Button>
      </div>
    </div>
    <div className="grid md:grid-cols-2 gap-5">
      <div className="min-w-0 space-y-2">
        <div className="flex justify-between gap-2"><label htmlFor="translation-source" className="font-semibold">النص الأصلي</label><span className="text-xs text-muted-foreground">{arNumber(text.length)} / {arNumber(10000)}</span></div>
        <textarea id="translation-source" dir="auto" value={text} disabled={loading} onChange={e => { const v = e.target.value; setText(v); const lang = detectLanguage(v); if (lang) setSource(lang); resetOutput(); }} className="w-full h-72 md:h-80 resize-y bg-input/40 border border-border rounded-lg p-4 text-base leading-loose focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="اكتب أو الصق النص هنا…" />
      </div>
      <div className="min-w-0 space-y-2">
        <label htmlFor="translation-result" className="font-semibold block">الترجمة{result && !complete ? " — غير مكتملة" : ""}</label>
        <textarea id="translation-result" readOnly value={result} dir={target === "ar" ? "rtl" : "ltr"} className="w-full h-72 md:h-80 resize-y bg-secondary/40 border border-border rounded-lg p-4 text-base leading-loose focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="ستظهر الترجمة هنا…" />
      </div>
    </div>
    <div className="flex justify-between items-center gap-3 flex-wrap">
      {loading ? <Button variant="outline" onClick={stop}><Square className="size-4" />إيقاف</Button> : <Button onClick={() => void run()} disabled={!text.trim()}><Languages className="size-4" />ترجم النص</Button>}
      <div className="flex gap-2">
        <Button variant="outline" disabled={!complete} onClick={() => void copy()}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "تم النسخ" : "نسخ الترجمة"}</Button>
        <Button variant="ghost" disabled={!complete} onClick={download}><Download className="size-4" />تنزيل TXT</Button>
      </div>
    </div>
    {!loading && !text.trim() && <p className="text-xs text-muted-foreground">الصق نصاً أو اكتبه في الخانة الأولى ليعمل زر الترجمة، ثم يمكنك نسخ الناتج أو تنزيله.</p>}
    <div role="status" aria-live="polite" className="min-h-7 text-sm text-muted-foreground flex items-center gap-2">{loading && <Loader2 className="size-4 animate-spin shrink-0" />}{status}{loading && progress !== null && <span>{arNumber(progress)}٪</span>}</div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <p className="text-xs text-muted-foreground leading-relaxed border-t border-border pt-4">الترجمة المحلية متاحة بين العربية والإنجليزية. حزم اللغة كبيرة وقد يستغرق تجهيزها وقتاً حسب جهازك واتصالك. الترجمة آلية؛ راجع المصطلحات والمعنى، خصوصاً في النصوص الطبية والقانونية.</p>
  </div>;
}
