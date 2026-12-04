import { useState } from "react";
import { PDFDocument } from "pdf-lib";
import { Button } from "@/components/ui/button";
import { ArrowUp, ArrowDown, X } from "lucide-react";
import { parseRanges } from "./pdf-ranges";
import { arNumber } from "@/lib/utils";

function save(bytes: Uint8Array, filename: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function PdfStudio() {
  const [files, setFiles] = useState<File[]>([]);
  const [range, setRange] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const move = (i: number, d: number) => setFiles((f) => {
    const n = [...f]; const j = i + d; if (j < 0 || j >= n.length) return f;
    const first = n[i], second = n[j];
    if (!first || !second) return f;
    n[i] = second; n[j] = first; return n;
  });

  const merge = async () => {
    setBusy(true); setMsg("");
    try {
      const out = await PDFDocument.create();
      for (const f of files) {
        const src = await PDFDocument.load(await f.arrayBuffer());
        (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p));
      }
      save(await out.save(), "merged.pdf");
      setMsg(`تم الدمج: ${arNumber(out.getPageCount())} صفحة`);
    } catch { setMsg("تعذّر قراءة أحد الملفات — تأكد أنه PDF غير محمي."); }
    setBusy(false);
  };

  const extract = async () => {
    const file = files[0];
    if (!file) return;
    setBusy(true); setMsg("");
    try {
      const src = await PDFDocument.load(await file.arrayBuffer());
      const idx = parseRanges(range, src.getPageCount());
      if (!idx.length) { setMsg("اكتب صفحات صحيحة مثل: ١-٣، ٥"); setBusy(false); return; }
      const out = await PDFDocument.create();
      (await out.copyPages(src, idx)).forEach((p) => out.addPage(p));
      save(await out.save(), "pages.pdf");
      setMsg(`تم استخراج ${arNumber(idx.length)} صفحة`);
    } catch (error) { setMsg(error instanceof Error ? error.message : "تعذّر قراءة الملف."); }
    setBusy(false);
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">🔒 ملفاتك تبقى على جهازك — الدمج والاستخراج يتمّان داخل المتصفح.</p>
      <label className="block border-2 border-dashed border-border rounded-2xl p-8 text-center cursor-pointer hover:border-primary">
        <input type="file" accept="application/pdf" multiple className="hidden" aria-label="اختر ملفات PDF" disabled={busy}
          onChange={(e) => { const selected = Array.from(e.target.files ?? []); setFiles((f) => [...f, ...selected]); setMsg(""); e.target.value = ""; }} />
        <div className="text-4xl mb-2">📄</div>
        <div className="font-semibold">أضف ملفات PDF</div>
      </label>
      {files.length > 0 && (
        <ol className="space-y-2">
          {files.map((f, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-center bg-secondary border border-border rounded-xl p-3">
              <span className="truncate">{arNumber(i + 1)}. {f.name}</span>
              <span className="flex gap-1 shrink-0">
                <Button size="icon" variant="ghost" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label="أعلى" title="أعلى"><ArrowUp /></Button>
                <Button size="icon" variant="ghost" disabled={busy || i === files.length - 1} onClick={() => move(i, 1)} aria-label="أسفل" title="أسفل"><ArrowDown /></Button>
                <Button size="icon" variant="ghost" disabled={busy} onClick={() => setFiles((x) => x.filter((_, k) => k !== i))} aria-label="حذف" title="حذف"><X /></Button>
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="grid sm:grid-cols-2 gap-3">
        <Button disabled={busy || files.length < 2} onClick={merge}>
          دمج الملفات بالترتيب
        </Button>
        <div className="flex gap-2">
          <input value={range} onChange={(e) => setRange(e.target.value)} placeholder="صفحات: ١-٣، ٥" className="flex-1 min-w-0 bg-input border border-border rounded-xl p-2" />
          <Button variant="outline" disabled={busy || files.length < 1 || !range.trim()} onClick={extract}>استخراج</Button>
        </div>
      </div>
      {files.length < 2 && <p className="text-xs text-muted-foreground">{files.length === 0 ? "اختر ملفين أو أكثر للدمج، أو ملفاً واحداً واكتب أرقام الصفحات للاستخراج." : "أضف ملفاً آخر لتفعيل الدمج، أو اكتب أرقام الصفحات لاستخراجها."}</p>}
      {msg && <p className="text-sm font-medium" role="status">{msg}</p>}
    </div>
  );
}
