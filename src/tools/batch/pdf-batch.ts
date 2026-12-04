import { parseRanges } from "../pdf-ranges";

export type SplitMode = "each" | "every" | "ranges";
/** Returns page-index groups; each group becomes one output PDF. Validates fully before any output. */
export function splitGroups(mode: SplitMode, total: number, value: string): number[][] {
  if (total < 1) throw new Error("الملف لا يحتوي صفحات.");
  if (mode === "each") return Array.from({ length: total }, (_, i) => [i]);
  if (mode === "every") {
    const n = Number(value.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))));
    if (!Number.isSafeInteger(n) || n < 1) throw new Error("اكتب عدد صفحات صحيحاً لكل ملف.");
    const out: number[][] = [];
    for (let i = 0; i < total; i += n) out.push(Array.from({ length: Math.min(n, total - i) }, (_, k) => i + k));
    return out;
  }
  const parts = value.split(/[;؛\n]/).map((p) => p.trim()).filter(Boolean);
  if (!parts.length) throw new Error("اكتب مجموعات مثل: ١-٣؛ ٤-٦");
  return parts.map((p) => parseRanges(p, total));
}

export const PAGE_SIZES = { fit: null, a4: [595.28, 841.89], letter: [612, 792] } as const;
export type PageSize = keyof typeof PAGE_SIZES;
/** Fit an image inside a page with margins, preserving its aspect ratio; landscape images get a landscape page. */
export function layoutImage(w: number, h: number, size: PageSize, margin: number) {
  const base = PAGE_SIZES[size];
  if (!base) return { pageW: w, pageH: h, x: 0, y: 0, width: w, height: h };
  const [a, b] = w > h ? [base[1], base[0]] : [base[0], base[1]];
  const scale = Math.min((a - 2 * margin) / w, (b - 2 * margin) / h);
  const width = w * scale, height = h * scale;
  return { pageW: a, pageH: b, x: (a - width) / 2, y: (b - height) / 2, width, height };
}
