import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { arNumber } from "@/lib/utils";

type Fmt = "image/jpeg" | "image/webp" | "image/png";
const EXT: Record<Fmt, string> = { "image/jpeg": "jpg", "image/webp": "webp", "image/png": "png" };
const kb = (b: number) => `${arNumber(Math.round(b / 1024))} ك.ب`;

type Item = { file: File; out?: Blob; url?: string; w?: number; h?: number; filename?: string };

async function processFile(file: File, fmt: Fmt, quality: number, maxW: number) {
  const bmp = await createImageBitmap(file);
  const scale = maxW > 0 && bmp.width > maxW ? maxW / bmp.width : 1;
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) { bmp.close(); throw new Error("Canvas unavailable"); }
  if (fmt === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob>((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error("fail"))), fmt, quality));
  return { blob, w, h };
}

export function ImageStudio() {
  const [items, setItems] = useState<Item[]>([]);
  const [fmt, setFmt] = useState<Fmt>("image/webp");
  const [quality, setQuality] = useState(0.75);
  const [maxW, setMaxW] = useState(1920);
  const [busy, setBusy] = useState(false);

  useEffect(() => () => items.forEach((i) => i.url && URL.revokeObjectURL(i.url)), [items]);

  const run = async (files: File[]) => {
    setBusy(true);
    const out: Item[] = [];
    for (const file of files) {
      try {
        const { blob, w, h } = await processFile(file, fmt, quality, maxW);
        out.push({ file, out: blob, url: URL.createObjectURL(blob), w, h, filename: file.name.replace(/\.[^.]+$/, "") + "." + EXT[blob.type as Fmt] });
      } catch { out.push({ file }); }
    }
    setItems(out);
    setBusy(false);
  };


  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">🔒 تتم المعالجة بالكامل داخل متصفحك — صورك لا تُرفع إلى أي خادم.</p>
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="text-sm">الصيغة
          <select value={fmt} onChange={(e) => setFmt(e.target.value as Fmt)} className="mt-1 w-full bg-input border border-border rounded-xl p-2">
            <option value="image/webp">WebP (الأصغر حجماً)</option>
            <option value="image/jpeg">JPG</option>
            <option value="image/png">PNG</option>
          </select>
        </label>
        <label className="text-sm">الجودة: {arNumber(Math.round(quality * 100))}٪
          <input type="range" min={0.3} max={1} step={0.05} value={quality} onChange={(e) => setQuality(+e.target.value)} className="mt-3 w-full" disabled={fmt === "image/png"} />
        </label>
        <label className="text-sm">أقصى عرض (بكسل، ٠ = بدون تغيير)
          <input type="number" min={0} value={maxW} onChange={(e) => setMaxW(+e.target.value)} className="mt-1 w-full bg-input border border-border rounded-xl p-2" />
        </label>
      </div>
      <label className="block border-2 border-dashed border-border rounded-2xl p-8 text-center cursor-pointer hover:border-primary">
        <input type="file" accept="image/*" multiple className="hidden" aria-label="اختر الصور" disabled={busy}
          onChange={(e) => e.target.files && run(Array.from(e.target.files))} />
        <div className="text-4xl mb-2">🖼️</div>
        <div className="font-semibold">{busy ? "جارٍ المعالجة…" : "اختر صوراً (يمكن اختيار عدة صور)"}</div>
      </label>
      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((it, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center bg-secondary border border-border rounded-xl p-3">
              <div className="min-w-0">
                <div className="truncate font-medium">{it.file.name}</div>
                {it.out ? (
                  <div className="text-xs text-muted-foreground">
                    {kb(it.file.size)} ← {kb(it.out.size)} · {arNumber(it.w ?? 0)}×{arNumber(it.h ?? 0)} ·{" "}
                    <span className={it.out.size < it.file.size ? "text-primary" : ""}>
                      {it.out.size < it.file.size ? `وفّرت ${arNumber(Math.round((1 - it.out.size / it.file.size) * 100))}٪` : "الحجم لم ينخفض"}
                    </span>
                  </div>
                ) : <div className="text-xs text-destructive">تعذّرت قراءة هذا الملف</div>}
              </div>
              {it.url && <Button asChild><a href={it.url} download={it.filename}>تنزيل</a></Button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
