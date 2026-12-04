/** Splits a tall rendered document into page slices, breaking only between blocks (lines, rows) when possible. */
export function pageBreaks(blocks: Array<[number, number]>, total: number, pageH: number): Array<[number, number]> {
  const pages: Array<[number, number]> = [];
  let start = 0;
  while (start < total - 1) {
    const limit = start + pageH;
    if (limit >= total) { pages.push([start, total]); break; }
    let end = start;
    for (const [top, bottom] of blocks) if (top >= start && bottom <= limit && bottom > end) end = bottom;
    if (end - start < pageH * 0.5) end = limit; // a single block taller than half a page: cut it
    pages.push([start, end]);
    start = end;
  }
  return pages.length ? pages : [[0, Math.max(1, total)]];
}

export type OfficeKind = "word" | "sheet";
export function officeKind(name: string): OfficeKind | null {
  if (/\.docx$/i.test(name)) return "word";
  if (/\.(xlsx|xlsm|xls|ods|csv)$/i.test(name)) return "sheet";
  return null;
}

export async function officeToHtml(file: File): Promise<string> {
  const raw = await convertOfficeToHtml(file);
  const { default: DOMPurify } = await import("dompurify");
  // Untrusted documents must never run scripts or active links in the page.
  return DOMPurify.sanitize(raw, { FORBID_TAGS: ["style", "form", "iframe"], ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|data:image\/)/i });
}

async function convertOfficeToHtml(file: File): Promise<string> {
  const kind = officeKind(file.name);
  if (kind === "word") {
    const mammoth = await import("mammoth");
    const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
    if (!value.trim()) throw new Error("empty");
    return value;
  }
  if (kind === "sheet") {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const parts = wb.SheetNames.map((name) => {
      const sheet = wb.Sheets[name];
      if (!sheet || !sheet["!ref"]) return "";
      const title = name.replace(/[<>&]/g, "");
      return `<h2>${title}</h2>${XLSX.utils.sheet_to_html(sheet, { header: "", footer: "" })}`;
    }).filter(Boolean);
    if (!parts.length) throw new Error("empty");
    return parts.join("");
  }
  throw new Error("unsupported");
}
