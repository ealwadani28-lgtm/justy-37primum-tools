/** Pure, browser-safe developer utilities. Nothing here performs network I/O. */
export type JsonResult = { ok: true; output: string; keys: number } | { ok: false; error: string; line?: number; column?: number };
export function processJson(input: string, mode: "pretty" | "minify" | "sort", indent = 2): JsonResult {
  try {
    let value: unknown = JSON.parse(input);
    if (mode === "sort") value = sortKeys(value);
    return { ok: true, output: JSON.stringify(value, null, mode === "minify" ? 0 : indent), keys: countKeys(value) };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    const pos = findJsonError(input);
    const before = input.slice(0, pos).split("\n");
    return { ok: false, error: message, line: before.length, column: (before.at(-1)?.length ?? 0) + 1 };
  }
}
/** Engine-independent offset of the first JSON syntax error (browsers word errors differently). */
export function findJsonError(src: string): number {
  let i = 0;
  const ws = () => { while (/\s/.test(src[i] ?? "")) i++; };
  const fail = (): never => { throw i; };
  const value = (): void => {
    ws(); const c = src[i];
    if (c === "{") { i++; ws(); if (src[i] === "}") { i++; return; }
      for (;;) { ws(); if (src[i] !== '"') fail(); str(); ws(); if (src[i] !== ":") fail(); i++; value(); ws();
        if (src[i] === ",") { i++; continue; } if (src[i] === "}") { i++; return; } fail(); } }
    if (c === "[") { i++; ws(); if (src[i] === "]") { i++; return; }
      for (;;) { value(); ws(); if (src[i] === ",") { i++; continue; } if (src[i] === "]") { i++; return; } fail(); } }
    if (c === '"') return str();
    const m = src.slice(i).match(/^(-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?|true|false|null)/);
    if (!m) fail(); i += m![0].length;
  };
  const str = () => { i++; while (i < src.length && src[i] !== '"') { if (src[i] === "\\") i++; else if (src.charCodeAt(i) < 32) fail(); i++; } if (src[i] !== '"') fail(); i++; };
  try { value(); ws(); if (i < src.length) fail(); return src.length; } catch (at) { return typeof at === "number" ? at : 0; }
}
function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys((v as Record<string, unknown>)[k])]));
  return v;
}
function countKeys(v: unknown): number {
  if (Array.isArray(v)) return v.reduce<number>((n, x) => n + countKeys(x), 0);
  if (v && typeof v === "object") return Object.values(v).reduce<number>((n, x) => n + 1 + countKeys(x), 0);
  return 0;
}

export function detectDelimiter(text: string): string {
  const line = text.split(/\r?\n/)[0] ?? "";
  return [",", ";", "\t", "|"].reduce((best, d) => (line.split(d).length > line.split(best).length ? d : best), ",");
}
/** RFC 4180 parser: quoted fields, escaped quotes, newlines inside quotes. */
export function parseCsv(text: string, delimiter = detectDelimiter(text)): string[][] {
  const rows: string[][] = []; let row: string[] = []; let field = ""; let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === delimiter) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (quoted) throw new Error("علامة اقتباس غير مغلقة في CSV.");
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((x) => x !== ""));
}
export function csvToJson(text: string, opts: { delimiter?: string; header?: boolean; types?: boolean } = {}) {
  const rows = parseCsv(text, opts.delimiter || detectDelimiter(text));
  const conv = (s: string): unknown => {
    if (!opts.types) return s;
    if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(s)) return Number(s);
    if (s === "true" || s === "false") return s === "true";
    if (s === "null" || s === "") return null;
    return s;
  };
  if (opts.header === false) return rows.map((r) => r.map(conv));
  const [head, ...body] = rows;
  if (!head) return [];
  const keys = head.map((h, i) => h.trim() || `column${i + 1}`);
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, conv(r[i] ?? "")])));
}
export function jsonToCsv(input: string, delimiter = ","): string {
  const data: unknown = JSON.parse(input);
  const list = Array.isArray(data) ? data : [data];
  if (!list.length) return "";
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    if (/^[=+\-@]/.test(s) && typeof v === "string") s = `'${s}`;
    return /["\n\r]/.test(s) || s.includes(delimiter) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  if (list.every(Array.isArray)) return list.map((r) => (r as unknown[]).map(cell).join(delimiter)).join("\n");
  const keys = [...new Set(list.flatMap((o) => (o && typeof o === "object" ? Object.keys(o) : [])))];
  if (!keys.length) throw new Error("JSON يجب أن يكون مصفوفة كائنات أو مصفوفات.");
  return [keys.map(cell).join(delimiter), ...list.map((o) => keys.map((k) => cell((o as Record<string, unknown>)?.[k])).join(delimiter))].join("\n");
}

export type RegexMatch = { index: number; text: string; groups: (string | undefined)[]; named?: Record<string, string | undefined> };
export function runRegex(pattern: string, flags: string, text: string, limit = 1000) {
  const re = new RegExp(pattern, flags.includes("g") ? flags : flags + "g");
  const matches: RegexMatch[] = [];
  for (const m of text.matchAll(re)) {
    matches.push({ index: m.index ?? 0, text: m[0], groups: m.slice(1), named: m.groups });
    if (matches.length >= limit) break;
  }
  return matches;
}
export function replaceRegex(pattern: string, flags: string, text: string, replacement: string) {
  return text.replace(new RegExp(pattern, flags), replacement);
}

export function encodeBase64(text: string, urlSafe = false) {
  const bytes = new TextEncoder().encode(text);
  let bin = ""; for (const b of bytes) bin += String.fromCharCode(b);
  const out = btoa(bin);
  return urlSafe ? out.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : out;
}
export function base64ToBytes(input: string): Uint8Array {
  let s = input.trim().replace(/^data:[^,]*,/, "").replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw new Error("النص يحتوي رموزاً ليست Base64.");
  s += "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(s);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
export function decodeBase64(input: string) {
  return new TextDecoder("utf-8", { fatal: true }).decode(base64ToBytes(input));
}
export function bytesToBase64(bytes: Uint8Array) {
  let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
