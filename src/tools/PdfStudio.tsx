import { useState } from "react";
import { PDFDocument } from "pdf-lib";
import { arNumber } from "@/lib/utils";

function save(bytes: Uint8Array, filename: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** "1-3,5" → zero-based indices */
export function parseRanges(spec: string, total: number): number[] {
  const out: number[] = [];
  for (const part of spec.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).split(/[,،]/)) {
    const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) continue;
    const a = +m[1], b = m[2] ? +m[2] : a;
    for (let p = Math.min(a, b); p <= Math.max(a, b); p++) if (p >= 1 && p <= total) out.push(p - 1);
  }
  return out;
}

export function PdfStudio() {
  const [files, setFiles] = useState<File[]>([]);
  const [range, setRange] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const move = (i: number, d: number) => setFiles((f) => {
    const n = [...f]; const j = i + d; if (j < 0 || j >= n.length) return f;
    [n[i], n[j]] = [n[j], n[i]]; return n;
  });

  const merge = async () => {
    setBusy(true); setMsg("");
    try {
      const out = await PDFDocument.create();
      for (const f of files) {
        const src = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
        (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p));
      }
      save(await out.save(), "merged.pdf");
      setMsg(`تم الدمج: ${arNumber(out.getPageCount())} صفحة`);
    } catch { setMsg("تعذّر قراءة أحد الملفات — تأكد أنه PDF غير محمي."); }
    setBusy(false);
  };

  const extract = async () => {
    setBusy(true); setMsg("");
    try {
      const src = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
      const idx = parseRanges(range, src.getPageCount());
      if (!idx.length) { setMsg("اكتب صفحات صحيحة مثل: ١-٣، ٥"); setBusy(false); return; }
      const out = await PDFDocument.create();
      (await out.copyPages(src, idx)).forEach((p) => out.addPage(p));
      save(await out.save(), "pages.pdf");
      setMsg(`تم استخراج ${arNumber(idx.length)} صفحة`);
    } catch { setMsg("تعذّر قراءة الملف."); }
    setBusy(false);
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">🔒 ملفاتك تبقى على جهازك — الدمج والاستخراج يتمّان داخل المتصفح.</p>
      <label className="block border-2 border-dashed border-border rounded-2xl p-8 text-center cursor-pointer hover:border-primary">
        <input type="file" accept="application/pdf" multiple className="hidden" aria-label="اختر ملفات PDF"
          onChange={(e) => e.target.files && setFiles((f) => [...f, ...Array.from(e.target.files!)])} />
        <div className="text-4xl mb-2">📄</div>
        <div className="font-semibold">أضف ملفات PDF</div>
      </label>
      {files.length > 0 && (
        <ol className="space-y-2">
          {files.map((f, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-center bg-secondary border border-border rounded-xl p-3">
              <span className="truncate">{arNumber(i + 1)}. {f.name}</span>
              <span className="flex gap-1 shrink-0">
                <button onClick={() => move(i, -1)} className="px-2 rounded-lg bg-card" aria-label="أعلى">↑</button>
                <button onClick={() => move(i, 1)} className="px-2 rounded-lg bg-card" aria-label="أسفل">↓</button>
                <button onClick={() => setFiles((x) => x.filter((_, k) => k !== i))} className="px-2 rounded-lg bg-card" aria-label="حذف">✕</button>
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="grid sm:grid-cols-2 gap-3">
        <button disabled={busy || files.length < 2} onClick={merge} className="bg-mint-gradient text-primary-foreground font-semibold py-3 rounded-xl disabled:opacity-50">
          دمج الملفات بالترتيب
        </button>
        <div className="flex gap-2">
          <input value={range} onChange={(e) => setRange(e.target.value)} placeholder="صفحات: ١-٣، ٥" className="flex-1 min-w-0 bg-input border border-border rounded-xl p-2" />
          <button disabled={busy || files.length < 1} onClick={extract} className="shrink-0 border border-border bg-card px-4 rounded-xl disabled:opacity-50">استخراج</button>
        </div>
      </div>
      {msg && <p className="text-sm font-medium" role="status">{msg}</p>}
    </div>
  );
}
