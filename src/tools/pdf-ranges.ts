/** Validate the complete selection before copying any pages. */
export function parseRanges(spec: string, total: number): number[] {
  const normalized = spec.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const out: number[] = [];
  for (const part of normalized.split(/[,،]/)) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match?.[1]) throw new Error("اكتب صفحات صحيحة مثل: ١-٣، ٥");
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end < start || end > total) {
      throw new Error("نطاق الصفحات غير صحيح أو يتجاوز عدد صفحات الملف.");
    }
    for (let page = start; page <= end; page++) out.push(page - 1);
  }
  return out;
}