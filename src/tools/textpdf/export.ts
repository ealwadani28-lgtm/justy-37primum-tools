import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { visualRuns, isRtl } from "./vector-text";

/** Box/baseline in PDF user-space points. */
export type TextEdit = { page: number; x: number; y: number; width: number; size: number; text: string; cover: boolean; bg: [number, number, number] };

let fonts: Promise<[ArrayBuffer, ArrayBuffer]> | null = null;
const loadFonts = () => (fonts ??= Promise.all(["/fonts/NotoNaskhArabic-Regular.ttf", "/fonts/NotoSans-Regular.ttf"].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error("font"); return r.arrayBuffer(); }))) as Promise<[ArrayBuffer, ArrayBuffer]>);

/** Keeps every page as original vectors; edited lines are covered and redrawn as real, selectable text. */
export async function exportEdited(bytes: Uint8Array, edits: TextEdit[]) {
  const doc = await PDFDocument.load(bytes);
  doc.registerFontkit(fontkit);
  const [arBytes, latBytes] = await loadFonts();
  const ar = await doc.embedFont(arBytes, { subset: true }), lat = await doc.embedFont(latBytes);
  const ink = rgb(0.08, 0.08, 0.08);
  for (const e of edits) {
    const page = doc.getPage(e.page);
    if (e.cover) page.drawRectangle({ x: e.x - 1, y: e.y - e.size * 0.32, width: e.width + 2, height: e.size * 1.32, color: rgb(...e.bg) });
    const runs = visualRuns(e.text).map((r) => { const font: PDFFont = r.arabic ? ar : lat; return { ...r, font, w: font.widthOfTextAtSize(r.text, e.size) }; });
    const total = runs.reduce((s, r) => s + r.w, 0);
    let x = isRtl(e.text) ? e.x + e.width - total : e.x;
    for (const r of runs) { page.drawText(r.text, { x, y: e.y, size: e.size, font: r.font, color: ink }); x += r.w; }
  }
  return doc.save();
}
