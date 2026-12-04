import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { arNumber } from "@/lib/utils";
import { downloadFile } from "../studio/download";
import { processJson, csvToJson, jsonToCsv, runRegex, replaceRegex, encodeBase64, decodeBase64, base64ToBytes, bytesToBase64 } from "./dev-engine";
import { Drop, Privacy, Status, area, field, fmtSize } from "./ui";

function useCopy() {
  const [msg, setMsg] = useState("");
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); setMsg("تم النسخ ✓"); } catch { setMsg("تعذّر النسخ — حدّد النص وانسخه يدوياً."); } };
  return { msg, setMsg, copy };
}
const Out = ({ value, label }: { value: string; label: string }) => <textarea readOnly value={value} aria-label={label} className={area} dir="ltr" />;
const local = "كل شيء يُعالج داخل متصفحك؛ لا يُرسل أي نص أو ملف.";

export function JsonTool() {
  const [input, setInput] = useState(""); const [indent, setIndent] = useState(2); const [out, setOut] = useState("");
  const { msg, setMsg, copy } = useCopy();
  const run = (mode: "pretty" | "minify" | "sort") => {
    const r = processJson(input, mode, indent);
    if (r.ok) { setOut(r.output); setMsg(`JSON صالح ✓ — ${arNumber(r.keys)} مفتاح`); }
    else { setOut(""); setMsg(`JSON غير صالح: السطر ${arNumber(r.line ?? 1)}، العمود ${arNumber(r.column ?? 1)}`); }
  };
  return (
    <div className="space-y-4">
      <Privacy>{local}</Privacy>
      <textarea value={input} onChange={(e) => setInput(e.target.value)} aria-label="JSON المدخل" placeholder='{"name": "Justlator"}' className={area} dir="ltr" />
      <div className="flex flex-wrap gap-2 items-center">
        <Button onClick={() => run("pretty")}>تنسيق</Button><Button variant="outline" onClick={() => run("minify")}>تصغير</Button>
        <Button variant="outline" onClick={() => run("sort")}>ترتيب المفاتيح</Button>
        <select aria-label="المسافة" value={indent} onChange={(e) => setIndent(+e.target.value)} className={field}><option value={2}>مسافتان</option><option value={4}>٤ مسافات</option><option value={1}>مسافة</option></select>
      </div>
      <Status msg={msg} />
      {out && <><Out value={out} label="JSON الناتج" /><div className="flex gap-2"><Button variant="outline" onClick={() => copy(out)}>نسخ</Button><Button variant="outline" onClick={() => downloadFile(out, "data.json", "application/json")}>تنزيل</Button></div></>}
    </div>
  );
}

export function CsvTool() {
  const [input, setInput] = useState(""); const [out, setOut] = useState(""); const [dir, setDir] = useState<"c2j" | "j2c">("c2j");
  const [delim, setDelim] = useState(""); const [types, setTypes] = useState(true);
  const { msg, setMsg, copy } = useCopy();
  const run = () => {
    try {
      const r = dir === "c2j" ? JSON.stringify(csvToJson(input, { delimiter: delim || undefined, types }), null, 2) : jsonToCsv(input, delim || ",");
      setOut(r); setMsg(dir === "c2j" ? `تم تحويل ${arNumber((JSON.parse(r) as unknown[]).length)} صف` : "تم التحويل إلى CSV ✓");
    } catch (e) { setOut(""); setMsg(e instanceof Error ? `خطأ: ${e.message}` : "تعذّر التحويل"); }
  };
  return (
    <div className="space-y-4">
      <Privacy>{local}</Privacy>
      <div className="grid grid-cols-2 gap-2">
        <Button variant={dir === "c2j" ? "default" : "outline"} aria-pressed={dir === "c2j"} onClick={() => { setDir("c2j"); setOut(""); }}>CSV ← JSON</Button>
        <Button variant={dir === "j2c" ? "default" : "outline"} aria-pressed={dir === "j2c"} onClick={() => { setDir("j2c"); setOut(""); }}>JSON ← CSV</Button>
      </div>
      <Drop icon="📑" label="افتح ملف CSV أو JSON" accept=".csv,.tsv,.json,.txt,text/csv,application/json" onFiles={async (f) => { const x = f[0]; if (x) setInput(await x.text()); }} />
      <textarea value={input} onChange={(e) => setInput(e.target.value)} aria-label="البيانات المدخلة" className={area} dir="ltr" placeholder={dir === "c2j" ? "name,age\nعيسى,30" : '[{"name":"عيسى","age":30}]'} />
      <div className="flex flex-wrap gap-3 items-center text-sm">
        <select aria-label="الفاصل" value={delim} onChange={(e) => setDelim(e.target.value)} className={field}>
          <option value="">{dir === "c2j" ? "اكتشاف الفاصل تلقائياً" : "فاصلة ,"}</option><option value=";">فاصلة منقوطة ;</option><option value={"\t"}>Tab</option><option value="|">|</option>
        </select>
        {dir === "c2j" && <label className="flex gap-2 items-center"><input type="checkbox" checked={types} onChange={(e) => setTypes(e.target.checked)} />تحويل الأرقام والقيم المنطقية</label>}
        <Button onClick={run}>تحويل</Button>
      </div>
      <Status msg={msg} />
      {out && <><Out value={out} label="الناتج" /><div className="flex gap-2"><Button variant="outline" onClick={() => copy(out)}>نسخ</Button>
        <Button variant="outline" onClick={() => dir === "c2j" ? downloadFile(out, "data.json", "application/json") : downloadFile("\uFEFF" + out, "data.csv", "text/csv;charset=utf-8")}>تنزيل</Button></div></>}
    </div>
  );
}

export function RegexTool() {
  const [pattern, setPattern] = useState("(\\d{3})-(\\d{4})"); const [flags, setFlags] = useState("g");
  const [text, setText] = useState("اتصل على 555-1234 أو 777-9876"); const [rep, setRep] = useState("[$1]");
  const result = useMemo(() => {
    if (!pattern) return { error: "", matches: [], replaced: text };
    try { return { error: "", matches: runRegex(pattern, flags, text), replaced: replaceRegex(pattern, flags, text, rep) }; }
    catch (e) { return { error: e instanceof Error ? e.message : "تعبير غير صالح", matches: [], replaced: "" }; }
  }, [pattern, flags, text, rep]);
  const toggle = (f: string) => setFlags((x) => (x.includes(f) ? x.replace(f, "") : x + f));
  const parts = useMemo(() => {
    const out: { t: string; hit: boolean }[] = []; let last = 0;
    for (const m of result.matches) { if (!m.text) continue; out.push({ t: text.slice(last, m.index), hit: false }, { t: m.text, hit: true }); last = m.index + m.text.length; }
    out.push({ t: text.slice(last), hit: false }); return out;
  }, [result.matches, text]);
  return (
    <div className="space-y-4">
      <Privacy>{local}</Privacy>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 font-mono" dir="ltr">
        <span>/</span><input value={pattern} onChange={(e) => setPattern(e.target.value)} aria-label="التعبير النمطي" className={`${field} w-full`} /><span>/{flags}</span>
      </div>
      <div className="flex flex-wrap gap-2" dir="ltr">
        {[["g", "كل التطابقات"], ["i", "تجاهل حالة الأحرف"], ["m", "متعدد الأسطر"], ["s", "النقطة تشمل السطر"], ["u", "Unicode"]].map(([f, t]) => (
          <Button key={f} size="sm" variant={flags.includes(f!) ? "default" : "outline"} aria-pressed={flags.includes(f!)} onClick={() => toggle(f!)} title={t}>{f} · {t}</Button>
        ))}
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} aria-label="النص للاختبار" className={area} />
      {result.error ? <p role="status" className="text-sm text-destructive">تعبير غير صالح: {result.error}</p> : (
        <>
          <p role="status" className="text-sm font-medium">{arNumber(result.matches.length)} تطابق</p>
          <div className="whitespace-pre-wrap rounded-xl border border-border p-3 text-sm" data-testid="regex-highlight">
            {parts.map((p, i) => (p.hit ? <mark key={i} className="bg-primary/30 text-foreground rounded px-0.5">{p.t}</mark> : <span key={i}>{p.t}</span>))}
          </div>
          {result.matches.length > 0 && (
            <ol className="text-sm space-y-1 font-mono" dir="ltr">
              {result.matches.slice(0, 100).map((m, i) => <li key={i}>#{i + 1} @{m.index}: "{m.text}"{m.groups.length > 0 && ` → ${m.groups.map((g, k) => `$${k + 1}=${g ?? "∅"}`).join(", ")}`}</li>)}
            </ol>
          )}
          <label className="block text-sm space-y-1">الاستبدال (استخدم $1 للمجموعات)<input value={rep} onChange={(e) => setRep(e.target.value)} className={`${field} w-full font-mono`} dir="ltr" /></label>
          <Out value={result.replaced} label="نتيجة الاستبدال" />
        </>
      )}
    </div>
  );
}

export function Base64Tool() {
  const [input, setInput] = useState(""); const [out, setOut] = useState(""); const [urlSafe, setUrlSafe] = useState(false);
  const { msg, setMsg, copy } = useCopy();
  const run = (enc: boolean) => {
    try { setOut(enc ? encodeBase64(input, urlSafe) : decodeBase64(input)); setMsg(enc ? "تم الترميز ✓" : "تم فك الترميز ✓"); }
    catch (e) { setOut(""); setMsg(enc ? "تعذّر الترميز" : e instanceof Error && e.message.includes("Base64") ? e.message : "النص ليس Base64 لنص UTF-8 — إن كان ملفاً استخدم «تنزيل كملف»."); }
  };
  const fromFile = async (f: File[]) => {
    const x = f[0]; if (!x) return;
    const b64 = bytesToBase64(new Uint8Array(await x.arrayBuffer()));
    setOut(`data:${x.type || "application/octet-stream"};base64,${b64}`); setMsg(`تم ترميز ${x.name} (${fmtSize(x.size)}) كرابط Data URL`);
  };
  const toFile = () => {
    try { const mime = input.match(/^data:([^;,]+)/)?.[1] ?? "application/octet-stream"; const bytes = base64ToBytes(input);
      downloadFile(bytes as BlobPart, `decoded.${mime.split("/")[1]?.replace(/[^a-z0-9]/g, "") || "bin"}`, mime); setMsg(`تم تنزيل ملف بحجم ${fmtSize(bytes.length)}`); }
    catch (e) { setMsg(e instanceof Error ? e.message : "تعذّر فك الترميز"); }
  };
  return (
    <div className="space-y-4">
      <Privacy>{local}</Privacy>
      <textarea value={input} onChange={(e) => setInput(e.target.value)} aria-label="النص المدخل" className={area} placeholder="اكتب نصاً للترميز أو الصق Base64 لفكّه" />
      <div className="flex flex-wrap gap-2 items-center">
        <Button onClick={() => run(true)}>ترميز إلى Base64</Button><Button variant="outline" onClick={() => run(false)}>فك الترميز</Button>
        <Button variant="outline" onClick={toFile}>تنزيل كملف</Button>
        <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={urlSafe} onChange={(e) => setUrlSafe(e.target.checked)} />صيغة آمنة للروابط</label>
      </div>
      <Drop icon="📎" label="رمّز ملفاً إلى Base64" accept="*/*" onFiles={fromFile} />
      <Status msg={msg} />
      {out && <><Out value={out} label="الناتج" /><Button variant="outline" onClick={() => copy(out)}>نسخ</Button></>}
    </div>
  );
}
