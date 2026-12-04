/** Explicitly opt tools into discovery only when they produce usable output. */
const availableSlugs = new Set([
  "image-compressor", "pdf-merge", "qr-generator", "translator",
  "whatsapp", "security-audit",
  "ai-content", "ai-image",
]);

export function isToolAvailable(slug: string): boolean {
  return availableSlugs.has(slug);
}