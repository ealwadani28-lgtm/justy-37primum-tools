import { createFileRoute, Link } from "@tanstack/react-router";
import { Translator } from "@/tools/Translator";
import { ToolErrorBoundary } from "@/components/ToolErrorBoundary";
import { Languages } from "lucide-react";
import { SITE } from "@/data/tools";
import { socialImageMeta } from "@/lib/social";

const title = "ترجمة عربي انجليزي بدون نت — الصق النص وانسخ الترجمة | Justlator";
const description = "ترجمة عربي انجليزي محلياً داخل المتصفح بدون تسجيل. الصق النص أو افتح ملف TXT وانسخ النتيجة. تحتاج لتنزيل حزمة اللغة أول مرة؛ لا نرفع النص أو الملف.";
export const Route = createFileRoute("/translate-arabic-english-offline")({
  head: () => ({
    meta: [
      { title }, { name: "description", content: description },
      { property: "og:title", content: title }, { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE.url}/translate-arabic-english-offline` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "index, follow" },
      ...socialImageMeta("offline-translator", "ترجمة عربي انجليزي دون اتصال بعد تنزيل حزمة اللغة أول مرة"),
    ],
    links: [{ rel: "canonical", href: `${SITE.url}/translate-arabic-english-offline` }],
  }),
  component: OfflineTranslation,
});

function OfflineTranslation() {
  return <main className="max-w-5xl mx-auto px-4 md:px-6 py-10 space-y-8">
    <Link to="/" className="text-sm text-muted-foreground hover:text-primary">← جميع أدوات Justlator</Link>
    <header className="space-y-4">
      <Languages className="size-10 text-primary" aria-hidden />
      <h1 className="text-3xl md:text-4xl font-bold leading-relaxed">ترجمة عربي انجليزي بدون نت</h1>
      <p className="text-muted-foreground text-lg leading-relaxed">ترجمة نصوصك الخاصة، دون حساب أو رفع مستند.</p>
    </header>
    <section aria-label="مترجم عربي إنجليزي" className="border-y border-border py-6">
      <ToolErrorBoundary toolName="المترجم المحلي"><Translator initialSource="ar" /></ToolErrorBoundary>
    </section>
    <section className="space-y-4">
      <h2 className="text-2xl font-bold">هل تعمل الترجمة دون اتصال فعلاً؟</h2>
      <p className="text-muted-foreground leading-loose">تتم معالجة النص على جهازك، وليس على خدمة ترجمة خارجية. يلزم الإنترنت أول مرة لتنزيل ملفات التشغيل وحزمة كل اتجاه ترجمة. بعد اكتمال تجهيز الحزمة يمكنك متابعة ترجمة النصوص في الصفحة المفتوحة حتى عند انقطاع الاتصال. إذا مسحت بيانات المتصفح أو أزال المتصفح الحزمة لتوفير المساحة، ستحتاج إلى تنزيلها مجدداً.</p>
      <p className="text-muted-foreground leading-loose">إعادة فتح الموقع بالكامل دون إنترنت تعتمد على توفر نسخة الموقع المحفوظة في متصفحك؛ لا نعد بذلك قبل اكتمال حفظها. الانتقال إلى اتجاه ترجمة لم تستخدمه من قبل يحتاج إلى تنزيل حزمته.</p>
    </section>
    <section className="space-y-4">
      <h2 className="text-2xl font-bold">ترجمة الرسائل والملاحظات مع الحفاظ على خصوصيتها</h2>
      <p className="text-muted-foreground leading-loose">يمكن ترجمة رسالة، وصف منتج أو ملاحظات دراسية بلصق النص مباشرة. فتح ملف TXT اختياري، ويُقرأ داخل المتصفح فقط. لا تُرسل النصوص أو الملفات إلى Justlator أو مزوّد النموذج؛ الاتصالات الخارجية تُستخدم لتنزيل ملفات النموذج العامة.</p>
    </section>
    <section className="space-y-4">
      <h2 className="text-2xl font-bold">حدود الترجمة المحلية</h2>
      <p className="text-muted-foreground leading-loose">هذه ترجمة آلية بين العربية والإنجليزية وليست ترجمة بشرية معتمدة. قد تحتاج الأسماء والمصطلحات المتخصصة إلى مراجعة. تقسيم النصوص الطويلة يحافظ على جميع الأجزاء، لكنه قد يقلل السياق بين المقاطع. لا تدعم هذه الصفحة ترجمة PDF أو استخراج النص من الصور.</p>
      <Link to="/tools/$slug" params={{ slug: "translator" }} className="text-primary underline underline-offset-4">مترجم النصوص من الإنجليزية إلى العربية</Link>
    </section>
  </main>;
}