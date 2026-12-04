import { useState } from "react";
import { PDFDocument } from "pdf-lib";
import { zipSync } from "fflate";
import { Button } from "@/components/ui/button";
import { ArrowUp, ArrowDown, X } from "lucide-react";
import { arNumber } from "@/lib/utils";
import { downloadFile } from "../studio/download";
import { openReader } from "../studio/pdf-engine";
import { splitGroups, layoutImage, type SplitMode, type PageSize } from "./pdf-batch";
import { Drop, Need, Privacy, Status, fmtSize, field } from "./ui";

const base = (name: string) => name.replace(/\.pdf$/i, "");
const canvasBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("تعذّر ترميز الصورة"))), type, q));

export function PdfCompress() {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"light" | "strong">("light");
  const [quality, setQuality] = useState(0.6);
  const [dpi, setDpi] = useState(110);
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!file) return; setBusy(true); setMsg("");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let out: Uint8Array;
      if (mode === "light") {
        const doc = await PDFDocument.load(bytes);
        out = await doc.save({ useObjectStreams: true });
      } else {
        const reader = await openReader(bytes); const doc = await PDFDocument.create();
        for (let p = 1; p <= reader.numPages; p++) {
          setMsg(`جارٍ معالجة الصفحة ${arNumber(p)} من ${arNumber(reader.numPages)}…`);
          const page = await reader.getPage(p); const v1 = page.getViewport({ scale: 1 });
          const vp = page.getViewport({ scale: dpi / 72 }); const c = document.createElement("canvas");
          c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
          const ctx = c.getContext("2d")!; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
          await page.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise;
          const img = await doc.embedJpg(new Uint8Array(await (await canvasBlob(c, "image/jpeg", quality)).arrayBuffer()));
          doc.addPage([v1.width, v1.height]).drawImage(img, { x: 0, y: 0, width: v1.width, height: v1.height });
        }
        out = await doc.save();
      }
      if (out.length >= bytes.length) { setMsg(`الملف مضغوط مسبقاً: الناتج (${fmtSize(out.length)}) ليس أصغر من الأصل (${fmtSize(bytes.length)}). جرّب الضغط القوي أو جودة أقل.`); }
      else {
        downloadFile(out as BlobPart, `${base(file.name)}-compressed.pdf`, "application/pdf");
        setMsg(`تم: ${fmtSize(bytes.length)} ← ${fmtSize(out.length)} (توفير ${arNumber(Math.round((1 - out.length / bytes.length) * 100))}٪)`);
      }
    } catch { setMsg("تعذّر قراءة الملف — تأكد أنه PDF سليم وغير محمي بكلمة مرور."); }
    setBusy(false);
  };
  return (
    <div className="space-y-5">
      <Privacy>يُضغط الملف داخل متصفحك ولا يُرفع لأي خادم.</Privacy>
      <Drop icon="🗜️" label="اختر ملف PDF للضغط" accept="application/pdf" disabled={busy} onFiles={(f) => { setFile(f[0] ?? null); setMsg(""); }} />
      {file && <p className="text-sm">{file.name} — {fmtSize(file.size)}</p>}
      <fieldset className="grid sm:grid-cols-2 gap-3">
        <legend className="sr-only">طريقة الضغط</legend>
        {([["light", "ضغط خفيف", "يحافظ على النص والجودة؛ توفير أقل."], ["strong", "ضغط قوي", "يحوّل الصفحات إلى صور مضغوطة؛ النص لا يعود قابلاً للتحديد."]] as const).map(([k, t, d]) => (
          <label key={k} className={`rounded-xl border p-3 cursor-pointer ${mode === k ? "border-primary bg-primary/10" : "border-border"}`}>
            <input type="radio" name="mode" className="sr-only" checked={mode === k} onChange={() => setMode(k)} />
            <div className="font-semibold">{t}</div><div className="text-xs text-muted-foreground">{d}</div>
          </label>
        ))}
      </fieldset>
      {mode === "strong" && (
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <label>الجودة: {arNumber(Math.round(quality * 100))}٪<input type="range" min={0.3} max={0.9} step={0.05} value={quality} onChange={(e) => setQuality(+e.target.value)} className="w-full" /></label>
          <label>الدقة: {arNumber(dpi)} نقطة/بوصة<input type="range" min={72} max={200} step={2} value={dpi} onChange={(e) => setDpi(+e.target.value)} className="w-full" /></label>
        </div>
      )}
      <Button disabled={!file || busy} onClick={run}>ضغط وتنزيل</Button>
      <Need show={!file}>اختر ملف PDF أولاً ليعمل زر الضغط.</Need>
      <Status msg={msg} />
    </div>
  );
}

export function PdfSplit() {
  const [file, setFile] = useState<File | null>(null); const [total, setTotal] = useState(0);
  const [mode, setMode] = useState<SplitMode>("each"); const [value, setValue] = useState("");
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const pick = async (f: File[]) => {
    const one = f[0]; setMsg(""); if (!one) return;
    try { const d = await PDFDocument.load(await one.arrayBuffer()); setFile(one); setTotal(d.getPageCount()); }
    catch { setFile(null); setTotal(0); setMsg("تعذّر قراءة الملف — تأكد أنه PDF غير محمي."); }
  };
  const run = async () => {
    if (!file) return; setBusy(true); setMsg("");
    try {
      const src = await PDFDocument.load(await file.arrayBuffer());
      const groups = splitGroups(mode, total, value); const files: Record<string, Uint8Array> = {};
      for (const [n, g] of groups.entries()) {
        const out = await PDFDocument.create(); (await out.copyPages(src, g)).forEach((p) => out.addPage(p));
        const first = (g[0] ?? 0) + 1, last = (g.at(-1) ?? 0) + 1;
        files[`${String(n + 1).padStart(2, "0")}-${base(file.name)}-p${first}${last !== first ? `-${last}` : ""}.pdf`] = await out.save();
      }
      downloadFile(zipSync(files, { level: 0 }) as BlobPart, `${base(file.name)}-split.zip`, "application/zip");
      setMsg(`تم إنشاء ${arNumber(groups.length)} ملف PDF داخل ملف ZIP واحد.`);
    } catch (e) { setMsg(e instanceof Error ? e.message : "تعذّر التقسيم."); }
    setBusy(false);
  };
  return (
    <div className="space-y-5">
      <Privacy>التقسيم يتم داخل متصفحك؛ الملف لا يغادر جهازك.</Privacy>
      <Drop icon="✂️" label="اختر ملف PDF للتقسيم" accept="application/pdf" disabled={busy} onFiles={pick} />
      {file && <p className="text-sm">{file.name} — {arNumber(total)} صفحة</p>}
      <div className="grid sm:grid-cols-3 gap-2">
        {([["each", "كل صفحة ملف"], ["every", "كل عدد صفحات"], ["ranges", "مجموعات مخصصة"]] as const).map(([k, t]) => (
          <Button key={k} variant={mode === k ? "default" : "outline"} aria-pressed={mode === k} onClick={() => { setMode(k); setValue(""); }}>{t}</Button>
        ))}
      </div>
      {mode !== "each" && (
        <label className="block text-sm space-y-1">
          <span>{mode === "every" ? "عدد الصفحات في كل ملف" : "المجموعات، افصل بينها بـ ؛ (مثال: ١-٣؛ ٤-٦؛ ٩)"}</span>
          <input value={value} onChange={(e) => setValue(e.target.value)} className={`${field} w-full`} inputMode={mode === "every" ? "numeric" : "text"} />
        </label>
      )}
      <Button disabled={!file || busy || (mode !== "each" && !value.trim())} onClick={run}>تقسيم وتنزيل ZIP</Button>
      <Need show={!file || (mode !== "each" && !value.trim())}>{!file ? "اختر ملف PDF أولاً ليعمل زر التقسيم." : "اكتب طريقة التقسيم في الخانة أعلاه."}</Need>
      <Status msg={msg} />
    </div>
  );
}

type Img = { file: File; url: string };
export function ImagesToPdf() {
  const [imgs, setImgs] = useState<Img[]>([]); const [size, setSize] = useState<PageSize>("a4");
  const [margin, setMargin] = useState(20); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const add = (f: File[]) => { const ok = f.filter((x) => x.type.startsWith("image/")); if (ok.length < f.length) setMsg("تم تجاهل ملفات ليست صوراً."); else setMsg(""); setImgs((p) => [...p, ...ok.map((file) => ({ file, url: URL.createObjectURL(file) }))]); };
  const move = (i: number, d: number) => setImgs((a) => { const n = [...a]; const j = i + d; const x = n[i], y = n[j]; if (!x || !y) return a; n[i] = y; n[j] = x; return n; });
  const run = async () => {
    setBusy(true); setMsg("");
    try {
      const doc = await PDFDocument.create();
      for (const { file, url } of imgs) {
        let bytes = new Uint8Array(await file.arrayBuffer());
        let img;
        if (file.type === "image/jpeg") img = await doc.embedJpg(bytes);
        else if (file.type === "image/png") img = await doc.embedPng(bytes);
        else {
          const el = new Image(); el.src = url; await el.decode();
          const c = document.createElement("canvas"); c.width = el.naturalWidth; c.height = el.naturalHeight;
          const ctx = c.getContext("2d")!; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(el, 0, 0);
          bytes = new Uint8Array(await (await canvasBlob(c, "image/jpeg", 0.92)).arrayBuffer()); img = await doc.embedJpg(bytes);
        }
        const l = layoutImage(img.width, img.height, size, size === "fit" ? 0 : margin);
        doc.addPage([l.pageW, l.pageH]).drawImage(img, { x: l.x, y: l.y, width: l.width, height: l.height });
      }
      const out = await doc.save(); downloadFile(out as BlobPart, "images.pdf", "application/pdf");
      setMsg(`تم إنشاء PDF من ${arNumber(imgs.length)} صورة — ${fmtSize(out.length)}`);
    } catch { setMsg("تعذّرت قراءة إحدى الصور — جرّب JPG أو PNG أو WebP."); }
    setBusy(false);
  };
  return (
    <div className="space-y-5">
      <Privacy>الصور تتحول إلى PDF داخل متصفحك ولا تُرفع.</Privacy>
      <Drop icon="🖼️" label="أضف صوراً (JPG، PNG، WebP)" accept="image/*" multiple disabled={busy} onFiles={add} />
      {imgs.length > 0 && (
        <ol className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {imgs.map((m, i) => (
            <li key={m.url} className="bg-secondary border border-border rounded-xl p-2 space-y-2">
              <img src={m.url} alt={`صورة ${i + 1}`} className="w-full aspect-square object-contain rounded-lg bg-background" />
              <div className="flex justify-between items-center text-xs"><span>{arNumber(i + 1)}</span>
                <span className="flex">
                  <Button size="icon" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="قبل"><ArrowUp /></Button>
                  <Button size="icon" variant="ghost" disabled={i === imgs.length - 1} onClick={() => move(i, 1)} aria-label="بعد"><ArrowDown /></Button>
                  <Button size="icon" variant="ghost" onClick={() => { URL.revokeObjectURL(m.url); setImgs((a) => a.filter((_, k) => k !== i)); }} aria-label="حذف"><X /></Button>
                </span></div>
            </li>
          ))}
        </ol>
      )}
      <div className="grid sm:grid-cols-2 gap-3 text-sm">
        <label className="space-y-1 block">مقاس الصفحة
          <select value={size} onChange={(e) => setSize(e.target.value as PageSize)} className={`${field} w-full`}>
            <option value="a4">A4</option><option value="letter">Letter</option><option value="fit">بمقاس الصورة</option>
          </select></label>
        {size !== "fit" && <label className="block">الهامش: {arNumber(margin)}<input type="range" min={0} max={72} value={margin} onChange={(e) => setMargin(+e.target.value)} className="w-full" /></label>}
      </div>
      <Button disabled={!imgs.length || busy} onClick={run}>إنشاء PDF وتنزيله</Button>
      <Need show={!imgs.length}>أضف صورة واحدة على الأقل ليعمل الزر.</Need>
      <Status msg={msg} />
    </div>
  );
}
