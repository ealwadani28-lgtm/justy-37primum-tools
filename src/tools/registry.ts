import { createElement, type ComponentType } from "react";
import { QrGenerator } from "./QrGenerator";
import { Translator } from "./Translator";
import { Whatsapp } from "./Whatsapp";
import { SecurityAudit } from "./SecurityAudit";
import { AiContent } from "./AiContent";
import { AiImage } from "./AiImage";
import { ImageStudio } from "./ImageStudio";
import { PdfStudio } from "./PdfStudio";
import { PdfEditor } from "./studio/PdfEditor";
import { WidgetStudio } from "./studio/WidgetStudio";
import { DataWorkspace } from "./studio/DataWorkspace";
import { SentimentStudio } from "./studio/SentimentStudio";
import { PdfCompress, PdfSplit, ImagesToPdf } from "./batch/PdfTools";
import { PdfTextEditor } from "./textpdf/PdfTextEditor";
import { OfficeToPdf } from "./batch/OfficeToPdf";
import { JsonTool, CsvTool, RegexTool, Base64Tool } from "./batch/DevTools";

const widget = (slug: string) => function WorkingWidget() { return createElement(WidgetStudio, {slug}); };
const workspace = (slug: string) => function WorkingWorkspace() { return createElement(DataWorkspace, {slug}); };
export const toolRegistry: Record<string, ComponentType> = {
 "ai-content": AiContent, "ai-image": AiImage, "image-compressor": ImageStudio,
 "pdf-merge": PdfStudio, "pdf-editor": PdfEditor, "qr-generator": QrGenerator,
 translator: Translator, whatsapp: Whatsapp, "security-audit": SecurityAudit,
 "sentiment-ai": SentimentStudio,
 "pdf-compress": PdfCompress, "pdf-split": PdfSplit, "images-to-pdf": ImagesToPdf, "office-to-pdf": OfficeToPdf, "pdf-text-editor": PdfTextEditor,
 "json-formatter": JsonTool, "csv-json": CsvTool, "regex-tester": RegexTool, base64: Base64Tool,
 "countdown": widget("countdown"),
 "counter": widget("counter"),
 "faq": widget("faq"),
 "polls": widget("polls"),
 "before-after": widget("before-after"),
 "recipes": widget("recipes"),
 "popup": widget("popup"),
 "menu": widget("menu"),
 "team": widget("team"),
 "charts": widget("charts"),
 "protection": widget("protection"),
 "pricing": widget("pricing"),
 "audio": widget("audio"),
 "timeline": widget("timeline"),
 "testimonials": widget("testimonials"),
 "open-hours": widget("open-hours"),
 "trust-badges": widget("trust-badges"),
 "gdpr": widget("gdpr"),
 "form-builder": widget("form-builder"),
 "marketing-automation": workspace("marketing-automation"),
 "logistics": workspace("logistics"),
 "projects-kanban": workspace("projects-kanban"),
 "crm-pipeline": workspace("crm-pipeline"),
 "payments-dashboard": workspace("payments-dashboard"),
 "bloom-analytics": workspace("bloom-analytics"),
};
