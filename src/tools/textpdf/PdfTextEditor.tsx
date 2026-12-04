import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, PageViewport } from "pdfjs-dist";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Copy, Download, Plus, Trash2, Type } from "lucide-react";
import { toast } from "sonner";
import { arNumber } from "@/lib/utils";
import { openReader, renderPage } from "../studio/pdf-engine";
import { downloadFile } from "../studio/download";
import { Drop, Privacy } from "../batch/ui";
import { exportEdited, type TextEdit } from "./export";
import { isRtl } from "./vector-text";

type Item = { key: string; str: string; x: number; y: number; width: number; size: number; box: [number, number, number, number] };
type Edit = TextEdit & { key: string; box: [number, number, number, number] };
const SCALE = 1.5;

export function PdfTextEditor() {
  const reader = useRef<PDFDocumentProxy | null>(null), bytes = useRef<Uint8Array | null>(null), canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewport = useRef<PageViewport | null>(null);
  const [name, setName] = useState(""), [count, setCount] = useState(0), [current, setCurrent] = useState(0);
  const [img, setImg] = useState(""), [size, setSize] = useState({ w: 1, h: 1 }), [items, setItems] = useState<Item[]>([]);
  const [edits, setEdits] = useState<Record<string, Edit>>({}), [active, setActive] = useState<string | null>(null), [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false), [busy, setBusy] = useState(false);

  useEffect(() => () => { void reader.current?.loadingTask.destroy(); }, []);
  useEffect(() => {
    const doc = reader.current; if (!doc) return;
    let cancelled = false;
    (async () => {
      const page = await doc.getPage(current + 1);
      const vp = page.getViewport({ scale: SCALE });
      const canvas = await renderPage(doc, current, 0, SCALE);
      const content = await page.getTextContent();
      if (cancelled) return;
      viewport.current = vp; canvasRef.current = canvas;
      const list: Item[] = [];
      content.items.forEach((raw, i) => {
        if (!("str" in raw) || !raw.str.trim()) return;
        const [a = 0, b = 0, , , e = 0, f = 0] = raw.transform as number[];
        const fs = Math.hypot(a, b) || raw.height || 10;
        const p1 = vp.convertToViewportPoint(e, f - fs * 0.3), p2 = vp.convertToViewportPoint(e + raw.width, f + fs), r = [p1[0], p1[1], p2[0], p2[1]];
        const box: [number, number, number, number] = [Math.min(r[0] ?? 0, r[2] ?? 0), Math.min(r[1] ?? 0, r[3] ?? 0), Math.abs((r[2] ?? 0) - (r[0] ?? 0)), Math.abs((r[3] ?? 0) - (r[1] ?? 0))];
        list.push({ key: `${current}:${i}`, str: raw.str, x: e, y: f, width: raw.width, size: fs, box });
      });
      setItems(list); setSize({ w: canvas.width, h: canvas.height }); setImg(canvas.toDataURL());
    })().catch(() => { if (!cancelled) toast.error("تعذر عرض الصفحة"); });
    return () => { cancelled = true; };
  }, [current, count]);

  const open = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setBusy(true);
    try {
      const data = new Uint8Array(await f.arrayBuffer());
      const doc = await openReader(data);
      await reader.current?.loadingTask.destroy();
      reader.current = doc; bytes.current = data;
      setName(f.name); setEdits({}); setActive(null); setCurrent(0); setCount(doc.numPages);
    } catch { toast.error("تعذر فتح PDF؛ اختر ملفاً سليماً غير محمي بكلمة مرور."); } finally { setBusy(false); }
  };

  const bgAt = (box: [number, number, number, number]): [number, number, number] => {
    const ctx = canvasRef.current?.getContext("2d"); if (!ctx) return [1, 1, 1];
    const d = ctx.getImageData(Math.max(0, Math.round(box[0]) - 2), Math.max(0, Math.round(box[1]) - 2), 1, 1).data;
    return [(d[0] ?? 255) / 255, (d[1] ?? 255) / 255, (d[2] ?? 255) / 255];
  };
  const select = (it: Item) => { setAdding(false); setActive(it.key); setDraft(edits[it.key]?.text ?? it.str); };
  const apply = () => {
    if (!active) return;
    const it = items.find((i) => i.key === active), old = edits[active];
    const base = old ?? (it ? { key: it.key, page: current, x: it.x, y: it.y, width: it.width, size: it.size, cover: true, bg: bgAt(it.box), box: it.box, text: it.str } : null);
    if (!base) return;
    setEdits((e) => ({ ...e, [active]: { ...base, text: draft } }));
    toast.success("تم تعديل النص");
  };
  const remove = () => { if (!active) return; setEdits((e) => { const n = { ...e }; delete n[active]; return n; }); setActive(null); };
  const addAt = (ev: React.MouseEvent<HTMLDivElement>) => {
    if (!adding || !viewport.current) return;
    const r = ev.currentTarget.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * size.w, py = ((ev.clientY - r.top) / r.height) * size.h;
    const [x = 0, y = 0] = viewport.current.convertToPdfPoint(px, py);
    const fs = 14, key = `new:${current}:${Date.now()}`;
    setEdits((e) => ({ ...e, [key]: { key, page: current, x, y, width: 0, size: fs, cover: false, bg: [1, 1, 1], text: "نص جديد", box: [px, py - fs * SCALE, fs * SCALE * 4, fs * SCALE * 1.3] } }));
    setAdding(false); setActive(key); setDraft("نص جديد");
  };
  const pageText = () => items.map((i) => edits[i.key]?.text ?? i.str).join(" ");
  const copyAll = async () => {
    const doc = reader.current; if (!doc) return;
    const parts: string[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const c = await (await doc.getPage(p)).getTextContent();
      parts.push(c.items.map((it, i) => ("str" in it ? (edits[`${p - 1}:${i}`]?.text ?? it.str) + (it.hasEOL ? "\n" : " ") : "")).join(""));
    }
    await navigator.clipboard.writeText(parts.join("\n\n").trim());
    toast.success("نُسخ نص المستند كاملاً");
  };
  const download = async () => {
    if (!bytes.current) return;
    setBusy(true);
    try { downloadFile((await exportEdited(bytes.current, Object.values(edits))) as BlobPart, name.replace(/\.pdf$/i, "") + "-edited.pdf", "application/pdf"); toast.success("تم تنزيل المستند — النص قابل للتحديد والنسخ"); }
    catch { toast.error("تعذر حفظ المستند"); } finally { setBusy(false); }
  };

  if (!count) return (
    <div className="space-y-5">
      <Privacy>يُفتح الملف ويُعدّل داخل متصفحك، ولا يُرفع لأي خادم.</Privacy>
      <Drop icon="✏️" label="اختر ملف PDF لتعديل نصه" accept="application/pdf" disabled={busy} onFiles={(f) => void open(f)} />
      <p className="text-xs text-muted-foreground">انقر على أي سطر في الصفحة لتعديله، أو أضف نصاً جديداً. يبقى الملف نصياً (غير محوّل لصور)، فيمكن تحديد النص ونسخه والبحث فيه.</p>
    </div>
  );

  const editsHere = Object.values(edits).filter((e) => e.page === current);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <Button onClick={() => void download()} disabled={busy}><Download />{busy ? "جارٍ الحفظ…" : "تنزيل PDF"}</Button>
        <Button variant={adding ? "default" : "outline"} aria-pressed={adding} onClick={() => { setAdding((a) => !a); setActive(null); }}><Plus />إضافة نص</Button>
        <Button variant="outline" onClick={() => void copyAll().catch(() => toast.error("تعذر النسخ"))}><Copy />نسخ نص المستند</Button>
        <Button variant="outline" onClick={() => void navigator.clipboard.writeText(pageText()).then(() => toast.success("نُسخ نص الصفحة"))}><Copy />نسخ نص الصفحة</Button>
        <label className="text-sm cursor-pointer text-primary underline">فتح ملف آخر<input type="file" accept="application/pdf" className="sr-only" aria-label="فتح ملف آخر" onChange={(e) => { void open(Array.from(e.target.files ?? [])); e.target.value = ""; }} /></label>
        <span className="ms-auto flex items-center gap-1 text-sm">
          <Button size="icon" variant="ghost" aria-label="الصفحة السابقة" disabled={current === 0} onClick={() => { setCurrent((c) => c - 1); setActive(null); }}><ChevronRight /></Button>
          {arNumber(current + 1)} / {arNumber(count)}
          <Button size="icon" variant="ghost" aria-label="الصفحة التالية" disabled={current === count - 1} onClick={() => { setCurrent((c) => c + 1); setActive(null); }}><ChevronLeft /></Button>
        </span>
      </div>
      <p role="status" className="text-xs text-primary">{adding ? "انقر على موضع في الصفحة لإضافة نص جديد." : items.length ? `انقر على أي سطر لتعديله (${arNumber(Object.keys(edits).length)} تعديل حتى الآن).` : "هذه الصفحة لا تحتوي نصاً قابلاً للتعديل (قد تكون صورة ممسوحة). يمكنك إضافة نص جديد."}</p>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
        <div className="overflow-auto max-h-[80vh] bg-secondary rounded-lg p-3">
          <div data-testid="text-pdf-page" className={`relative mx-auto bg-paper ${adding ? "cursor-crosshair" : ""}`} style={{ width: "100%", maxWidth: size.w, aspectRatio: `${size.w}/${size.h}`, containerType: "inline-size" }} onClick={addAt}>
            {img && <img src={img} alt={`صفحة ${arNumber(current + 1)}`} className="block w-full h-full pointer-events-none" draggable={false} />}
            {items.map((it) => (
              <button key={it.key} type="button" data-testid="pdf-text-item" title={it.str} aria-label={`تعديل: ${it.str}`} onClick={(e) => { e.stopPropagation(); select(it); }}
                className={`absolute rounded-sm hover:bg-primary/20 ${active === it.key ? "outline outline-2 outline-primary" : ""} ${adding ? "pointer-events-none" : ""}`}
                style={{ left: `${(it.box[0] / size.w) * 100}%`, top: `${(it.box[1] / size.h) * 100}%`, width: `${(it.box[2] / size.w) * 100}%`, height: `${(it.box[3] / size.h) * 100}%` }} />
            ))}
            {editsHere.map((e) => (
              <div key={e.key} data-testid="pdf-text-edit" onClick={(ev) => { ev.stopPropagation(); setActive(e.key); setDraft(e.text); }} dir={isRtl(e.text) ? "rtl" : "ltr"}
                className={`absolute whitespace-nowrap text-paper-ink leading-none flex items-end cursor-pointer ${isRtl(e.text) ? "justify-end" : ""} ${active === e.key ? "outline outline-2 outline-primary" : ""}`}
                style={{ left: `${(e.box[0] / size.w) * 100}%`, top: `${(e.box[1] / size.h) * 100}%`, minWidth: `${(e.box[2] / size.w) * 100}%`, height: `${(e.box[3] / size.h) * 100}%`, background: e.cover ? `rgb(${e.bg.map((c) => Math.round(c * 255)).join(",")})` : undefined, fontSize: `${(e.size * SCALE / size.w) * 100}cqw` }}>
                <span style={{ fontSize: "inherit" }}>{e.text}</span>
              </div>
            ))}
          </div>
        </div>
        <aside className="space-y-3 lg:sticky lg:top-24">
          {active ? (
            <>
              <label className="block text-sm font-semibold">النص
                <textarea aria-label="نص السطر" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} dir="auto" className="mt-2 w-full rounded-md border border-border bg-input p-2 text-sm font-normal" />
              </label>
              <div className="flex gap-2"><Button onClick={apply} disabled={!draft.trim()}><Type />تطبيق</Button>{edits[active] && <Button variant="outline" onClick={remove}><Trash2 />إلغاء التعديل</Button>}</div>
            </>
          ) : <p className="text-sm text-muted-foreground">اختر سطراً من الصفحة لتعديله.</p>}
          <p className="text-[11px] leading-relaxed text-muted-foreground">بقية الصفحة تبقى كما هي في الملف الأصلي. السطر المعدّل يُغطّى بلون خلفيته ويُكتب فوقه بخط Noto، فقد يختلف شكل الخط قليلاً. النص الأصلي يبقى مخفياً تحت التغطية، لذا لإخفاء معلومة سرية استخدم «حجب دائم» في محرر PDF.</p>
        </aside>
      </div>
    </div>
  );
}
