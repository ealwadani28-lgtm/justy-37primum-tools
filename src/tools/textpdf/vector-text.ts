import { ArabicShaper } from "arabic-persian-reshaper";

export type Run = { text: string; arabic: boolean };
const AR = /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]/u;
const LATIN = /[A-Za-z0-9\u00c0-\u024f]/u;

export const isRtl = (text: string) => { for (const ch of text) { if (AR.test(ch)) return true; if (LATIN.test(ch)) return false; } return false; };

/** Splits a logical line into script runs, then returns them in visual left-to-right order with Arabic shaped (characters stay logical; fontkit reverses RTL glyphs). */
export function visualRuns(text: string): Run[] {
  const runs: Run[] = [];
  for (const ch of text) {
    const kind = AR.test(ch) ? true : LATIN.test(ch) ? false : null;
    const last = runs.at(-1);
    if (last && (kind === null || kind === last.arabic)) last.text += ch;
    else runs.push({ text: ch, arabic: kind ?? isRtl(text) });
  }
  const rtl = isRtl(text);
  const shaped = runs.map((r) => (r.arabic ? { arabic: true, text: ArabicShaper.convertArabic(r.text) } : r));
  return rtl ? shaped.reverse() : shaped;
}
