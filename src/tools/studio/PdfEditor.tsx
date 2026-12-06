import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { PDFDocument } from 'pdf-lib';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Button } from '@/components/ui/button';
import { FilePlus2, FolderOpen, Download, Type, PenLine, ImagePlus, Highlighter, Square, ShieldX, Hand, Undo2, Redo2, RotateCw, Trash2, ArrowUp, ArrowDown, ChevronRight, ChevronLeft, ZoomIn, ZoomOut, X, Plus } from 'lucide-react';
import { arNumber } from '@/lib/utils';
import { toast } from 'sonner';
import { clampMark, openReader, renderPage, exportPdf, type Mark, type PagePlan } from './pdf-engine';
import { downloadFile, readDataUrl } from './download';

type Mode = 'select' | Mark['kind'];
type Box = { x: number; y: number; width: number; height: number };
const modes = [
  { id: 'select', label: 'تحريك الإضافات', Icon: Hand },
  { id: 'text', label: 'إضافة نص', Icon: Type },
  { id: 'signature', label: 'توقيع', Icon: PenLine },
  { id: 'image', label: 'إضافة صورة', Icon: ImagePlus },
  { id: 'highlight', label: 'تظليل', Icon: Highlighter },
  { id: 'cover', label: 'استبدال مرئي', Icon: Square },
  { id: 'redact', label: 'حجب دائم', Icon: ShieldX },
] as const;
const hints: Record<Mode, string> = {
  select: 'اسحب أي إضافة لتحريكها، أو اخترها لتغيير حجمها أو حذفها.',
  text: 'اكتب النص ثم اضغط «أضف النص»، أو انقر على المكان المطلوب في الصفحة.',
  signature: 'ارسم توقيعك واعتمده، وسيظهر على الصفحة لتسحبه إلى مكانه.',
  image: 'اختر صورة، وستظهر على الصفحة لتسحبها إلى مكانها.',
  highlight: 'اسحب فوق الجزء المراد تظليله في الصفحة.',
  cover: 'اسحب فوق المنطقة لتغطيتها بلون الورقة، ثم أضف نصاً جديداً فوقها.',
  redact: 'اسحب فوق المعلومة لحجبها نهائياً بمستطيل داكن.',
};
const isBox = (m: Mode): m is 'highlight' | 'cover' | 'redact' => m === 'highlight' || m === 'cover' || m === 'redact';

/** Renders text wrapped to maxWidth canvas px, so long paragraphs stay readable instead of shrinking to one line. */
async function textImage(text: string, size: number, ink: string, maxWidth = Infinity) {
  await document.fonts.ready;
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  if (!ctx) throw new Error('تعذر رسم النص');
  const font = `${size * 2}px Cairo, sans-serif`;
  ctx.font = font;
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/u).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width + 16 > maxWidth) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  c.width = Math.max(40, ...lines.map((l) => Math.ceil(ctx.measureText(l).width) + 16));
  c.height = Math.ceil(lines.length * size * 2.8 + size * 0.6);
  ctx.font = font; ctx.fillStyle = ink;
  const rtl = /[\u0600-\u06ff]/.test(text);
  ctx.direction = rtl ? 'rtl' : 'ltr'; ctx.textAlign = rtl ? 'right' : 'left';
  lines.forEach((l, i) => ctx.fillText(l, rtl ? c.width - 8 : 8, (i + 1) * size * 2.7));
  return { data: c.toDataURL('image/png'), width: c.width, height: c.height };
}

export function PdfEditor() {
  const reader = useRef<PDFDocumentProxy | null>(null), bytes = useRef<Uint8Array | null>(null);
  const signatureCanvas = useRef<HTMLCanvasElement | null>(null), stage = useRef<HTMLDivElement | null>(null);
  const [pages, setPages] = useState<PagePlan[]>([]), [current, setCurrent] = useState(0), [mode, setMode] = useState<Mode>('select');
  const [name, setName] = useState('document.pdf'), [busy, setBusy] = useState(false), [pageImage, setPageImage] = useState('');
  const [dimensions, setDimensions] = useState({ width: 833, height: 1179 });
  const [text, setText] = useState(''), [fontSize, setFontSize] = useState(20), [signOpen, setSignOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null), [zoom, setZoom] = useState(100);
  const [undo, setUndo] = useState<PagePlan[][]>([]), [redo, setRedo] = useState<PagePlan[][]>([]);
  const [draft, setDraft] = useState<Box | null>(null);
  const drag = useRef<{ id: string; x: number; y: number; old: PagePlan[]; resize?: boolean } | null>(null);
  const boxStart = useRef<{ x: number; y: number } | null>(null), drawing = useRef(false), hasSignature = useRef(false);
  const page = pages[current];
  const selectedMark = page?.marks.find((m) => m.id === selected);

  useEffect(() => () => { void reader.current?.loadingTask.destroy(); }, []);
  useEffect(() => {
    let cancelled = false;
    if (!page || !reader.current) { setPageImage(''); return; }
    setPageImage('');
    renderPage(reader.current, page.source, page.rotation)
      .then((canvas) => { if (!cancelled) { setDimensions({ width: canvas.width, height: canvas.height }); setPageImage(canvas.toDataURL()); } })
      .catch(() => { if (!cancelled) toast.error('تعذر عرض الصفحة'); });
    return () => { cancelled = true; };
  }, [page?.source, page?.rotation, pages.length]);

  const commit = (next: PagePlan[], select: string | null = null) => { setUndo((old) => [...old, pages]); setRedo([]); setPages(next); setSelected(select); };
  const addMark = (mark: Mark) => { const m = clampMark(mark); commit(pages.map((p, i) => (i === current ? { ...p, marks: [...p.marks, m] } : p)), m.id); setMode('select'); };
  const updateMark = (id: string, fn: (m: Mark) => Mark) => setPages((old) => old.map((p, i) => (i === current ? { ...p, marks: p.marks.map((m) => (m.id === id ? clampMark(fn(m)) : m)) } : p)));
  const removeSelected = () => { if (selected) commit(pages.map((p, i) => (i === current ? { ...p, marks: p.marks.filter((m) => m.id !== selected) } : p))); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected) { e.preventDefault(); removeSelected(); }
      if (e.key === 'Escape') { setMode('select'); setDraft(null); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  async function loadBytes(data: Uint8Array, filename: string) {
    const next = await openReader(data);
    await reader.current?.loadingTask.destroy();
    reader.current = next; bytes.current = data;
    setPages(Array.from({ length: next.numPages }, (_, source) => ({ id: crypto.randomUUID(), source, rotation: 0, marks: [] })));
    setName(filename); setCurrent(0); setUndo([]); setRedo([]); setSelected(null);
  }
  async function loadFiles(files: File[]) {
    const pdfs = files.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
    if (!pdfs.length) { if (files.length) toast.error('اختر ملف PDF'); return; }
    setBusy(true);
    try {
      const merged = await PDFDocument.create();
      for (const file of pdfs) { const doc = await PDFDocument.load(await file.arrayBuffer()); const copied = await merged.copyPages(doc, doc.getPageIndices()); copied.forEach((p) => merged.addPage(p)); }
      if (!merged.getPageCount()) throw new Error('empty');
      await loadBytes(await merged.save(), pdfs.length === 1 ? (pdfs[0]?.name ?? 'document.pdf') : 'combined.pdf');
      setMode('select');
      toast.success(`تم فتح ${arNumber(merged.getPageCount())} صفحة`);
    } catch { toast.error('تعذر فتح PDF؛ اختر ملفاً سليماً غير محمي بكلمة مرور.'); } finally { setBusy(false); }
  }
  async function blank() {
    const doc = await PDFDocument.create(); doc.addPage([595, 842]);
    await loadBytes(await doc.save(), 'new-document.pdf');
  }
  async function chooseMode(id: Mode) {
    if (!pages.length) { setBusy(true); try { await blank(); } catch { toast.error('تعذر إنشاء المستند'); return; } finally { setBusy(false); } }
    setMode(id); setDraft(null);
    if (id === 'signature') setSignOpen(true);
  }

  /** Builds an image mark sized from its pixels, centred on (cx, cy) in page fractions. */
  async function imageMark(kind: 'text' | 'signature' | 'image', data: string, pxW: number, pxH: number, cx: number, cy: number, extra: Partial<Mark> = {}) {
    let width = pxW / dimensions.width, height = pxH / dimensions.height;
    const fit = Math.min(1, 0.9 / width, 0.9 / height); width *= fit; height *= fit;
    return { id: crypto.randomUUID(), kind, data, x: cx - width / 2, y: cy - height / 2, width, height, ...extra } as Mark;
  }
  async function addText(cx = 0.5, cy = 0.2) {
    if (!text.trim()) { toast.error('اكتب النص أولاً'); return; }
    const ink = getComputedStyle(document.documentElement).getPropertyValue('--pdf-ink').trim();
    const img = await textImage(text, fontSize, ink, (0.8 * dimensions.width) / 0.7);
    // Text canvas is drawn at 2px per point; the page preview renders at 1.4px per point.
    addMark(await imageMark('text', img.data, img.width * 0.7, img.height * 0.7, cx, cy, { text, size: fontSize }));
    toast.success('أُضيف النص — اسحبه لمكانه');
  }
  async function addPicture(kind: 'signature' | 'image', data: string, cx = 0.5, cy = 0.75) {
    const img = new Image(); img.src = data; await img.decode();
    const target = (kind === 'signature' ? 0.35 : 0.45) * dimensions.width;
    addMark(await imageMark(kind, data, target, target * (img.height / img.width), cx, cy));
    toast.success(kind === 'signature' ? 'أُضيف التوقيع — اسحبه لمكانه' : 'أُضيفت الصورة — اسحبها لمكانها');
  }
  async function retext(mark: Mark, value: string, size: number) {
    if (!value.trim()) return;
    const ink = getComputedStyle(document.documentElement).getPropertyValue('--pdf-ink').trim();
    const img = await textImage(value, size, ink, (0.8 * dimensions.width) / 0.7);
    const width = (img.width * 0.7) / dimensions.width, height = (img.height * 0.7) / dimensions.height;
    updateMark(mark.id, (m) => ({ ...m, data: img.data, text: value, size, width, height }));
  }

  const point = (e: React.PointerEvent) => { const r = stage.current?.getBoundingClientRect(); if (!r) return null; return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }; };
  function stageDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!page || busy || !pageImage) return;
    const p = point(e); if (!p) return;
    if (mode === 'select') { setSelected(null); return; }
    if (isBox(mode)) { boxStart.current = p; setDraft({ x: p.x, y: p.y, width: 0, height: 0 }); e.currentTarget.setPointerCapture(e.pointerId); return; }
    if (mode === 'text') void addText(p.x, p.y).catch(() => toast.error('تعذرت إضافة النص'));
    if (mode === 'signature') setSignOpen(true);
  }
  function stageMove(e: React.PointerEvent<HTMLDivElement>) {
    const s = boxStart.current, p = point(e); if (!s || !p) return;
    setDraft({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), width: Math.abs(p.x - s.x), height: Math.abs(p.y - s.y) });
  }
  function stageUp() {
    const s = boxStart.current; boxStart.current = null;
    if (!s || !draft || !isBox(mode)) { setDraft(null); return; }
    const box = draft.width < 0.01 || draft.height < 0.005 ? { x: s.x - 0.15, y: s.y - 0.015, width: 0.3, height: 0.03 } : draft;
    setDraft(null);
    addMark({ id: crypto.randomUUID(), kind: mode, ...box });
  }

  function startDrag(e: React.PointerEvent<HTMLDivElement>, mark: Mark) {
    if (mode !== 'select') return;
    e.stopPropagation(); setSelected(mark.id);
    const p = point(e); if (!p) return;
    drag.current = { id: mark.id, x: p.x - mark.x, y: p.y - mark.y, old: pages };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function startResize(e: React.PointerEvent<HTMLDivElement>, mark: Mark) {
    if (mode !== 'select') return;
    e.stopPropagation(); e.preventDefault(); setSelected(mark.id);
    drag.current = { id: mark.id, x: 0, y: 0, old: pages, resize: true };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function moveDrag(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current, p = point(e); if (!d || !p) return;
    if (d.resize) {
      updateMark(d.id, (m) => {
        let width = Math.max(0.02, p.x - m.x), height = Math.max(0.01, p.y - m.y);
        if (m.data) { const ratio = m.height / m.width; height = width * ratio; if (m.y + height > 1) { height = 1 - m.y; width = height / ratio; } }
        return { ...m, width, height };
      });
      return;
    }
    updateMark(d.id, (m) => ({ ...m, x: p.x - d.x, y: p.y - d.y }));
  }
  function finishDrag() { if (drag.current) { const old = drag.current.old; setUndo((h) => [...h, old]); setRedo([]); drag.current = null; } }
  const signLast = useRef<{ x: number; y: number } | null>(null), signMid = useRef<{ x: number; y: number } | null>(null);
  function signPoint(e: { clientX: number; clientY: number }, c: HTMLCanvasElement) { const r = c.getBoundingClientRect(); return { x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height }; }
  function signTo(ctx: CanvasRenderingContext2D, p: { x: number; y: number }) {
    const last = signLast.current, mid0 = signMid.current; if (!last || !mid0) return;
    if (Math.hypot(p.x - last.x, p.y - last.y) < 0.8) return;
    const mid = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
    ctx.beginPath(); ctx.moveTo(mid0.x, mid0.y); ctx.quadraticCurveTo(last.x, last.y, mid.x, mid.y); ctx.stroke();
    signLast.current = p; signMid.current = mid;
  }
  function signEnd(c: HTMLCanvasElement) { const ctx = c.getContext('2d'), last = signLast.current, mid = signMid.current; if (ctx && last && mid && drawing.current) { ctx.beginPath(); ctx.moveTo(mid.x, mid.y); ctx.lineTo(last.x, last.y); ctx.stroke(); } drawing.current = false; signLast.current = signMid.current = null; }
  function movePage(direction: number) { const next = [...pages], dest = current + direction, a = next[current], b = next[dest]; if (!a || !b) return; next[current] = b; next[dest] = a; commit(next); setCurrent(dest); }
  function doUndo() { const prev = undo.at(-1); if (!prev) return; setRedo((o) => [...o, pages]); setPages(prev); setUndo((o) => o.slice(0, -1)); setCurrent((i) => Math.min(i, prev.length - 1)); setSelected(null); }
  function doRedo() { const next = redo.at(-1); if (!next) return; setUndo((o) => [...o, pages]); setPages(next); setRedo((o) => o.slice(0, -1)); setCurrent((i) => Math.min(i, next.length - 1)); setSelected(null); }
  async function download() {
    if (!bytes.current || !reader.current) return;
    setBusy(true);
    try { const result = await exportPdf(bytes.current, reader.current, pages); downloadFile(result as BlobPart, name.replace(/\.pdf$/i, '') + '-edited.pdf', 'application/pdf'); toast.success('تم تنزيل المستند المعدّل'); }
    catch { toast.error('تعذر تصدير المستند'); } finally { setBusy(false); }
  }

  const openButton = (label: string, big = false) => (
    <Button asChild variant={big ? 'default' : 'outline'} size={big ? 'lg' : 'default'} disabled={busy}>
      <label className="cursor-pointer"><FolderOpen />{label}<input aria-label={label} className="hidden" type="file" accept="application/pdf" multiple disabled={busy} onChange={(e) => { void loadFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }} /></label>
    </Button>
  );

  return (
    <div className="min-w-0">
      <header className="max-w-7xl mx-auto px-4 md:px-8 pt-8 pb-6">
        <Link to="/" className="text-xs text-muted-foreground">→ جميع الأدوات</Link>
        <div className="flex flex-wrap items-end justify-between gap-4 mt-5">
          <div>
            <div className="text-xs text-primary mb-2">JUSTLATOR / DOCUMENT STUDIO</div>
            <h1 className="text-3xl md:text-4xl font-bold">ورق <span className="text-muted-foreground font-normal text-xl">— محرر PDF</span></h1>
            <p className="mt-2 text-xs text-muted-foreground">ملفاتك لا تغادر جهازك · توقيع مرئي، لا شهادة رقمية</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {openButton('فتح PDF')}
            <Button variant="outline" disabled={busy} onClick={() => { setBusy(true); blank().catch(() => toast.error('تعذر إنشاء المستند')).finally(() => setBusy(false)); }}><FilePlus2 />صفحة جديدة</Button>
            <Button disabled={busy || !pages.length} onClick={() => void download()}><Download />{busy ? 'جارٍ المعالجة' : 'تنزيل PDF'}</Button>
          </div>
        </div>
      </header>

      <div className="border-y border-border bg-card/80 sticky top-20 z-30">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-3 flex gap-2 flex-wrap items-center">
          {modes.map(({ id, label, Icon }) => (
            <Button key={id} title={label} aria-label={label} aria-pressed={mode === id} size="icon" variant={mode === id ? 'default' : 'ghost'} disabled={busy} onClick={() => void chooseMode(id)}><Icon /></Button>
          ))}
          <span className="h-6 w-px bg-border mx-1" />
          <Button title="تراجع" aria-label="تراجع" size="icon" variant="ghost" disabled={!undo.length} onClick={doUndo}><Undo2 /></Button>
          <Button title="إعادة" aria-label="إعادة" size="icon" variant="ghost" disabled={!redo.length} onClick={doRedo}><Redo2 /></Button>
          <span className="text-xs text-muted-foreground ms-auto">{pages.length ? `${arNumber(current + 1)} / ${arNumber(pages.length)}` : 'لا يوجد مستند'}</span>
        </div>
        <div className="max-w-7xl mx-auto px-4 md:px-8 pb-3 space-y-3">
          <p role="status" className="text-xs text-primary">
            {pages.length ? `${modes.find((m) => m.id === mode)?.label} — ${hints[mode]}` : 'افتح ملف PDF أو اختر أي أداة لتبدأ على صفحة فارغة.'}
          </p>
          {mode === 'text' && (
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-end sm:flex">
              <label className="block text-xs min-w-0 sm:flex-1">النص
                <textarea aria-label="النص المضاف" rows={2} autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="اكتب هنا…" className="mt-1 w-full rounded-md border border-border bg-input p-2 text-sm" />
              </label>
              <label className="block text-xs w-20 shrink-0">الحجم
                <input aria-label="حجم الخط" type="number" min={8} max={72} value={fontSize} onChange={(e) => setFontSize(Math.max(8, Math.min(72, Number(e.target.value) || 8)))} className="mt-1 w-full rounded-md border border-border bg-input p-2 text-sm" />
              </label>
              <Button className="col-span-2 sm:col-span-1" disabled={!text.trim()} onClick={() => void addText().catch(() => toast.error('تعذرت إضافة النص'))}><Plus />أضف النص</Button>
            </div>
          )}
          {mode === 'image' && (
            <Button asChild variant="outline"><label className="cursor-pointer"><ImagePlus />اختر صورة<input aria-label="صورة المستند" type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; try { await addPicture('image', await readDataUrl(file)); } catch { toast.error('تعذرت قراءة الصورة'); } }} /></label></Button>
          )}
          {mode === 'signature' && !signOpen && <Button variant="outline" onClick={() => setSignOpen(true)}><PenLine />ارسم التوقيع</Button>}
        </div>
      </div>

      {!pages.length ? (
        <section className="max-w-7xl mx-auto px-4 md:px-8 py-16 min-h-96 flex flex-col items-center justify-center border-b border-border text-center" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void loadFiles(Array.from(e.dataTransfer.files)); }}>
          <div className="text-7xl font-bold text-primary opacity-30 mb-8" aria-hidden>وَرَق</div>
          <h2 className="text-2xl font-semibold">مستندك، بين يديك</h2>
          <p className="text-muted-foreground text-sm mt-4">اسحب ملف PDF إلى هنا، أو:</p>
          <div className="flex flex-wrap gap-3 justify-center mt-6">
            {openButton('اختر ملف PDF', true)}
            <Button size="lg" variant="outline" disabled={busy} onClick={() => void chooseMode('text')}><Type />اكتب على صفحة فارغة</Button>
          </div>
          <p className="text-muted-foreground text-xs mt-6">قراءة · كتابة · توقيع · صور · تظليل · حجب · ترتيب الصفحات</p>
        </section>
      ) : (
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-5 grid lg:grid-cols-[180px_minmax(0,1fr)_220px] gap-5 items-start">
          <aside className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto lg:max-h-[70vh] pb-2">
            {pages.map((p, i) => (
              <Button key={p.id} aria-label={`صفحة ${arNumber(i + 1)}`} variant="ghost" className={`shrink-0 justify-start gap-2 border ${i === current ? 'border-primary bg-primary/15 text-primary' : 'border-border text-foreground'}`} onClick={() => { setCurrent(i); setSelected(null); }}>
                <span className="text-sm font-medium">صفحة {arNumber(i + 1)}</span>{p.marks.length > 0 && <PenLine className="text-primary" />}
              </Button>
            ))}
          </aside>
          <section className="min-w-0 space-y-3">
            <div className="flex gap-1 items-center flex-wrap">
              <Button title="الصفحة السابقة" aria-label="الصفحة السابقة" size="icon" variant="ghost" disabled={current === 0} onClick={() => { setCurrent((i) => i - 1); setSelected(null); }}><ChevronRight /></Button>
              <Button title="الصفحة التالية" aria-label="الصفحة التالية" size="icon" variant="ghost" disabled={current === pages.length - 1} onClick={() => { setCurrent((i) => i + 1); setSelected(null); }}><ChevronLeft /></Button>
              <span className="text-xs truncate flex-1 min-w-0">{name}</span>
              <Button title="تصغير" aria-label="تصغير" size="icon" variant="ghost" onClick={() => setZoom((z) => Math.max(50, z - 25))}><ZoomOut /></Button>
              <span className="text-xs">{arNumber(zoom)}٪</span>
              <Button title="تكبير" aria-label="تكبير" size="icon" variant="ghost" onClick={() => setZoom((z) => Math.min(200, z + 25))}><ZoomIn /></Button>
            </div>
            <div className="overflow-auto max-h-[78vh] bg-secondary p-3 md:p-6 rounded-lg">
              <div ref={stage} data-testid="pdf-page" className={`relative bg-paper text-paper-ink mx-auto touch-none select-none ${mode === 'select' ? '' : 'cursor-crosshair'}`} style={{ width: `${zoom}%`, aspectRatio: `${dimensions.width}/${dimensions.height}`, minWidth: zoom > 100 ? `${zoom}%` : undefined }} onPointerDown={stageDown} onPointerMove={stageMove} onPointerUp={stageUp} onPointerCancel={() => { boxStart.current = null; setDraft(null); }}>
                {pageImage ? <img src={pageImage} alt={`صفحة ${arNumber(current + 1)}`} draggable={false} className="block w-full h-full pointer-events-none" /> : <div className="absolute inset-0 flex items-center justify-center text-sm">جارٍ عرض الصفحة…</div>}
                {page?.marks.map((mark) => (
                  <div key={mark.id} data-testid="pdf-mark" data-kind={mark.kind} title={modes.find((m) => m.id === mark.kind)?.label} className={`absolute ${mode === 'select' ? 'cursor-move' : 'pointer-events-none'} ${selected === mark.id ? 'outline outline-2 outline-primary' : ''} ${mark.kind === 'cover' ? 'bg-paper' : mark.kind === 'redact' ? 'bg-paper-ink' : mark.kind === 'highlight' ? 'bg-document-highlight' : ''}`} style={{ left: `${mark.x * 100}%`, top: `${mark.y * 100}%`, width: `${mark.width * 100}%`, height: `${mark.height * 100}%` }} onPointerDown={(e) => startDrag(e, mark)} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={finishDrag}>
                    {mark.data && <img src={mark.data} alt={mark.kind === 'signature' ? 'التوقيع' : mark.kind === 'text' ? 'النص المضاف' : 'الصورة المضافة'} draggable={false} className="w-full h-full pointer-events-none" />}
                    {mode === 'select' && selected === mark.id && <div role="slider" aria-label="تغيير حجم العنصر" aria-valuenow={Math.round(mark.width * 100)} title="اسحب لتغيير الحجم" className="absolute -bottom-2.5 -right-2.5 size-5 rounded-full bg-primary border-2 border-background shadow-md cursor-nwse-resize touch-none" onPointerDown={(e) => startResize(e, mark)} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={finishDrag} />}
                  </div>
                ))}
                {draft && <div className={`absolute outline outline-1 outline-primary ${mode === 'cover' ? 'bg-paper' : mode === 'redact' ? 'bg-paper-ink' : 'bg-document-highlight'}`} style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%`, width: `${draft.width * 100}%`, height: `${draft.height * 100}%` }} />}
              </div>
            </div>
          </section>
          <aside className="space-y-5 lg:sticky lg:top-56">
            <div className="flex gap-1">
              <Button title="تدوير الصفحة" aria-label="تدوير الصفحة" variant="outline" size="icon" disabled={Boolean(page?.marks.length)} onClick={() => commit(pages.map((p, i) => (i === current ? { ...p, rotation: (p.rotation + 90) % 360 } : p)))}><RotateCw /></Button>
              <Button title="أعلى" aria-label="أعلى" variant="outline" size="icon" disabled={current === 0} onClick={() => movePage(-1)}><ArrowUp /></Button>
              <Button title="أسفل" aria-label="أسفل" variant="outline" size="icon" disabled={current === pages.length - 1} onClick={() => movePage(1)}><ArrowDown /></Button>
              <Button title="حذف الصفحة" aria-label="حذف الصفحة" variant="outline" size="icon" disabled={pages.length === 1} onClick={() => { commit(pages.filter((_, i) => i !== current)); setCurrent((i) => Math.min(i, pages.length - 2)); }}><Trash2 /></Button>
            </div>
            {page?.marks.length ? <p className="text-[11px] text-muted-foreground">تدوير الصفحة متاح قبل إضافة النصوص والتوقيعات.</p> : null}
            {selectedMark && (
              <div className="border-t border-border pt-4 space-y-3">
                {selectedMark.kind === 'text' && (
                  <label className="block text-xs">تعديل النص
                    <textarea aria-label="تعديل النص المحدد" rows={3} defaultValue={selectedMark.text ?? ''} key={selectedMark.id} onFocus={() => { setUndo((h) => [...h, pages]); setRedo([]); }} onChange={(e) => void retext(selectedMark, e.target.value, selectedMark.size ?? fontSize)} className="mt-2 w-full rounded-md border border-border bg-input p-2 text-sm" />
                  </label>
                )}
                <label className="block text-xs">عرض العنصر
                  <input aria-label="عرض العنصر" type="range" min={2} max={95} value={Math.round(selectedMark.width * 100)} onPointerDown={() => { setUndo((h) => [...h, pages]); setRedo([]); }} onChange={(e) => { const width = Number(e.target.value) / 100; updateMark(selectedMark.id, (m) => ({ ...m, width, height: m.data ? m.height * (width / m.width) : m.height })); }} className="mt-2 w-full" />
                </label>
                {!selectedMark.data && (
                  <label className="block text-xs">ارتفاع العنصر
                    <input aria-label="ارتفاع العنصر" type="range" min={1} max={60} value={Math.round(selectedMark.height * 100)} onPointerDown={() => { setUndo((h) => [...h, pages]); setRedo([]); }} onChange={(e) => { const height = Number(e.target.value) / 100; updateMark(selectedMark.id, (m) => ({ ...m, height })); }} className="mt-2 w-full" />
                  </label>
                )}
                <Button variant="outline" onClick={removeSelected}><Trash2 />حذف الإضافة</Button>
              </div>
            )}
            <p className="text-[11px] leading-relaxed text-muted-foreground">الإضافات مرئية فوق الصفحة. الصفحات المعدلة تُحفظ كصور، بما فيها الحجب؛ لا يبقى النص الأصلي المخفي قابلاً للاستخراج منها.</p>
          </aside>
        </div>
      )}

      {signOpen && (
        <div className="fixed inset-0 z-50 bg-background/90 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="رسم التوقيع">
          <div className="w-full max-w-lg rounded-lg border border-border bg-card p-5 space-y-4">
            <div className="flex justify-between"><h2 className="text-xl font-bold">توقيعك</h2><Button size="icon" variant="ghost" title="إغلاق" aria-label="إغلاق التوقيع" onClick={() => setSignOpen(false)}><X /></Button></div>
            <p className="text-xs text-muted-foreground">ارسم بالفأرة أو بإصبعك داخل المربع.</p>
            <canvas ref={signatureCanvas} width={600} height={180} aria-label="لوحة التوقيع" className="w-full bg-paper rounded-md border border-border touch-none cursor-crosshair"
              onPointerDown={(e) => { e.preventDefault(); const c = e.currentTarget, ctx = c.getContext('2d'); if (!ctx) return; drawing.current = true; hasSignature.current = true; c.setPointerCapture(e.pointerId); const p = signPoint(e, c); ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--pdf-ink').trim(); ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2); ctx.fill(); signLast.current = p; signMid.current = p; }}
              onPointerMove={(e) => { if (!drawing.current) return; const c = e.currentTarget, ctx = c.getContext('2d'); if (!ctx) return; const events = e.nativeEvent.getCoalescedEvents?.() ?? []; for (const ev of events.length ? events : [e.nativeEvent]) signTo(ctx, signPoint(ev, c)); }}
              onPointerUp={(e) => signEnd(e.currentTarget)} onPointerCancel={(e) => signEnd(e.currentTarget)} onLostPointerCapture={(e) => signEnd(e.currentTarget)} />
            <div className="flex gap-2">
              <Button onClick={() => { const c = signatureCanvas.current; if (!hasSignature.current || !c) { toast.error('ارسم توقيعك أولاً'); return; } const data = c.toDataURL('image/png'); hasSignature.current = false; setSignOpen(false); void addPicture('signature', data).catch(() => toast.error('تعذرت إضافة التوقيع')); }}>اعتماد التوقيع</Button>
              <Button variant="outline" onClick={() => { const c = signatureCanvas.current; c?.getContext('2d')?.clearRect(0, 0, c.width, c.height); hasSignature.current = false; }}>مسح</Button>
            </div>
            <p className="text-xs text-muted-foreground">توقيع مرئي فقط، ليس توقيعاً رقمياً بشهادة.</p>
          </div>
        </div>
      )}
    </div>
  );
}
