/** Explicitly opt tools into discovery only when they produce usable output. */
const availableSlugs = new Set([
  "image-compressor", "pdf-merge", "qr-generator", "translator",
  "whatsapp", "security-audit",
  "ai-content", "ai-image",
  "pdf-editor", "pdf-text-editor", "pdf-compress", "pdf-split", "images-to-pdf", "office-to-pdf",
  "json-formatter", "csv-json", "regex-tester", "base64", "countdown", "counter", "faq", "polls", "before-after",
  "recipes", "popup", "menu", "team", "charts", "protection", "pricing",
  "audio", "timeline", "testimonials", "open-hours", "trust-badges", "gdpr",
  "form-builder", "sentiment-ai", "marketing-automation", "logistics",
  "projects-kanban", "crm-pipeline", "payments-dashboard", "bloom-analytics",
]);

export function isToolAvailable(slug: string): boolean {
  return availableSlugs.has(slug);
}