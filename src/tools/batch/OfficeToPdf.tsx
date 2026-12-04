import { useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { Button } from "@/components/ui/button";
import { arNumber } from "@/lib/utils";
import { downloadFile } from "../studio/download";
import { officeKind, officeToHtml, pageBreaks } from "./office-engine";
import { Drop, Need, Privacy, Status, fmtSize } from "./ui";

const A4 = { w: 595.28, h: 841.89 };
const docCss = `.office-doc{font-family:Cairo,Arial,sans-serif;font-size:15px;line-height:1.7;unicode-bidi:plaintext}
.office-doc h1{font-size:26px;font-weight:700;margin:14px 0}.office-doc h2{font-size:20px;font-weight:700;margin:12px 0}.office-doc h3{font-size:17px;font-weight:700;margin:10px 0}
.office-doc p{margin:0 0 10px}.office-doc ul,.office-doc ol{padding-inline-start:24px;margin:0 0 10px}.office-doc ul{list-style:disc}.office-doc ol{list-style:decimal}
.office-doc img{max-width:100%;height:auto}.office-doc table{border-collapse:collapse;margin:0 0 16px;font-size:13px}
.office-doc td,.office-doc th{border:1px solid currentColor;padding:4px 8px;vertical-align:top;white-space:nowrap}
.office-doc p,.office-doc li,.office-doc h1,.office-doc h2,.office-doc h3{unicode-bidi:plaintext;text-align:start}`;

export function OfficeToPdf() {
  const [file, setFile] = useState<File | null>(null), [html, setHtml] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const paper = useRef<HTMLDivElement | null>(null);

  const pick = async (f: File[]) => {
    const one = f[0]; setMsg(""); setHtml(""); setFile(null);
    if (!one) return;
    if (!officeKind(one.name)) { setMsg(/\.doc$/i.test(one.name) ? "صيغة ‎.doc القديمة غير مدعومة؛ احفظ الملف بصيغة ‎.docx من Word ثم أعد المحاولة." : "اختر ملف Word ‎(.docx) أو Excel ‎(.xlsx / .xls / .csv)."); return; }
    setBusy(true);
    try { setHtml(await officeToHtml(one)); setFile(one); }
    catch { setMsg("تعذّرت قراءة الملف؛ تأكد أنه سليم وغير محمي بكلمة مرور."); }
    finally { setBusy(false); }
  };

  const run = async () => {
    const el = paper.current; if (!el || !file) return;
    setBusy(true); setMsg("جارٍ إنشاء الصفحات على جهازك…");
    try {
      await document.fonts.ready;
      const { default: html2canvas } = await import("html2canvas-pro");
      const scale = 2, width = el.scrollWidth, total = el.scrollHeight;
      const pageH = Math.round(width * (A4.h / A4.w));
      const base = el.getBoundingClientRect().top;
      const blocks: Array<[number, number]> = Array.from(el.querySelectorAll("p,li,tr,h1,h2,h3,h4,img")).map((n) => { const r = n.getBoundingClientRect(); return [r.top - base, r.bottom - base]; });
      const canvas = await html2canvas(el, { scale, backgroundColor: getComputedStyle(el).backgroundColor, width, height: total, windowWidth: width });
      const doc = await PDFDocument.create();
      const margin = 48, pages = pageBreaks(blocks, total, pageH - margin * 2);
      for (const [start, end] of pages) {
        const c = document.createElement("canvas"); c.width = width * scale; c.height = pageH * scale;
        const ctx = c.getContext("2d"); if (!ctx) throw new Error("canvas");
        ctx.fillStyle = getComputedStyle(el).backgroundColor; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(canvas, 0, start * scale, width * scale, (end - start) * scale, 0, margin * scale, width * scale, (end - start) * scale);
        const jpg = await doc.embedJpg(await (await fetch(c.toDataURL("image/jpeg", 0.92))).arrayBuffer());
        const page = doc.addPage([A4.w, A4.h]); page.drawImage(jpg, { x: 0, y: 0, width: A4.w, height: A4.h });
      }
      downloadFile((await doc.save()) as BlobPart, file.name.replace(/\.[^.]+$/, "") + ".pdf", "application/pdf");
      setMsg(`تم إنشاء PDF من ${arNumber(pages.length)} صفحة وتنزيله.`);
    } catch { setMsg("تعذّر إنشاء PDF من هذا الملف."); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <Privacy>يُقرأ الملف ويُحوَّل داخل متصفحك، ولا يُرفع لأي خادم.</Privacy>
      <Drop icon="📄" label="اختر ملف Word أو Excel" accept=".docx,.xlsx,.xlsm,.xls,.ods,.csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={busy} onFiles={(f) => void pick(f)} />
      {file && <p className="text-sm">{file.name} — {fmtSize(file.size)}</p>}
      <Button disabled={!file || busy} onClick={() => void run()}>{busy ? "جارٍ المعالجة…" : "تحويل إلى PDF وتنزيله"}</Button>
      <Need show={!file && !busy}>اختر ملف ‎.docx أو ‎.xlsx أولاً لتظهر المعاينة ويعمل زر التحويل.</Need>
      <Status msg={msg} />
      <p className="text-xs text-muted-foreground">يحافظ على النصوص والعناوين والقوائم والجداول والصور. الصفحات تُحفظ كصور عالية الدقة، فلا يمكن تحديد النص داخل الـ PDF الناتج، وقد تختلف الخطوط والتنسيقات الدقيقة عن Word.</p>
      {html && (
        <div className="overflow-auto max-h-[70vh] bg-secondary rounded-lg p-4">
          <style>{docCss}</style>
          <div ref={paper} data-testid="office-preview" dir="auto" className="office-doc bg-paper text-paper-ink mx-auto p-14 w-[794px] min-w-max" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      )}
    </div>
  );
}
