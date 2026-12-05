import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { allTools, SITE } from "@/data/tools";
import { isToolAvailable } from "@/data/tool-availability";
import { Button } from "@/components/ui/button";
import { ToolLayout } from "@/components/ToolLayout";
import { toolRegistry } from "@/tools/registry";
import { ToolErrorBoundary } from "@/components/ToolErrorBoundary";
import { PdfEditor } from "@/tools/studio/PdfEditor";
import { socialImageMeta } from "@/lib/social";

export const Route = createFileRoute("/tools/$slug")({
  component: ToolPage,
  // نلقي notFound() في اللودر حتى ترجع الاستجابة 404 حقيقي بدل 200-مع-noindex.
  // Google كان يبلّغ عن هذه الصفحات كـ "Excluded by 'noindex' tag"؛ الآن سيراها كـ 404 عادي.
  loader: ({ params }) => {
    const t = allTools.find((x) => x.slug === params.slug);
    if (!t) throw notFound();
    return { tool: t };
  },
  notFoundComponent: () => (
    <div className="max-w-2xl mx-auto p-12 text-center">
      <h1 className="text-3xl font-bold">الأداة غير موجودة</h1>
    </div>
  ),
  head: ({ params, loaderData }) => {
    const t = loaderData?.tool ?? allTools.find((x) => x.slug === params.slug);
    if (!t) {
      return {
        meta: [
          { title: "الأداة غير موجودة | Justlator Tools" },
          { name: "robots", content: "noindex, follow" },
        ],
      };
    }

    const url = `${SITE.url}/tools/${t.slug}`;
    return {
      meta: [
        { title: t.seoTitle },
        { name: "description", content: t.seoDescription },
        { name: "keywords", content: t.keywords.join(", ") },
        { name: "robots", content: "index, follow, max-image-preview:large" },
        { property: "og:title", content: t.seoTitle },
        { property: "og:description", content: t.seoDescription },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { property: "og:locale", content: "ar_SA" },
        { property: "og:site_name", content: SITE.name },
        { property: "article:section", content: t.category },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: t.seoTitle },
        { name: "twitter:description", content: t.seoDescription },
        ...socialImageMeta(`tools/${t.slug}`, `${t.name} — ${t.description}`),
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: isToolAvailable(t.slug) ? [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: t.name,
            description: t.seoDescription,
            url,
            applicationCategory: "WebApplication",
            operatingSystem: "Any",
            inLanguage: "ar",
            isAccessibleForFree: true,
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            keywords: t.keywords.join(", "),
            featureList: t.useCases?.join(" • "),
            audience: t.targetAudience
              ? { "@type": "Audience", audienceType: t.targetAudience.join(", ") }
              : undefined,
            publisher: { "@type": "Organization", name: SITE.name, url: SITE.url },
          }),
        },
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "الرئيسية", item: SITE.url },
              { "@type": "ListItem", position: 2, name: t.category, item: SITE.url },
              { "@type": "ListItem", position: 3, name: t.name, item: url },
            ],
          }),
        },
        ...(t.importance && t.importance.length
          ? [
              {
                type: "application/ld+json" as const,
                children: JSON.stringify({
                  "@context": "https://schema.org",
                  "@type": "FAQPage",
                  mainEntity: [
                    {
                      "@type": "Question",
                      name: `ما هي أداة ${t.name}؟`,
                      acceptedAnswer: {
                        "@type": "Answer",
                        text: t.definition || t.seoDescription,
                      },
                    },
                    {
                      "@type": "Question",
                      name: `لماذا أستخدم ${t.name}؟`,
                      acceptedAnswer: {
                        "@type": "Answer",
                        text: t.importance.join(" "),
                      },
                    },
                    ...(t.useCases && t.useCases.length
                      ? [
                          {
                            "@type": "Question",
                            name: `أمثلة على استخدام ${t.name}؟`,
                            acceptedAnswer: {
                              "@type": "Answer",
                              text: t.useCases.join(" — "),
                            },
                          },
                        ]
                      : []),
                    {
                      "@type": "Question",
                      name: `هل ${t.name} مجانية؟`,
                      acceptedAnswer: {
                        "@type": "Answer",
                        text: `نعم، ${t.name} مجانية بالكامل ضمن منصّة ${SITE.name} — تعمل من المتصفح بدون تسجيل أو تثبيت.`,
                      },
                    },
                  ],
                }),
              },
            ]
          : []),
      ] : [],
    };
  },
});

function ToolPage() {
  const { slug } = Route.useParams();
  const tool = allTools.find((t) => t.slug === slug);
  if (!tool) throw notFound();
  if (!isToolAvailable(slug)) {
    return (
      <main className="max-w-3xl mx-auto px-6 py-12 space-y-6">
        <Link to="/" className="text-primary">العودة لجميع الأدوات ←</Link>
        <h1 className="text-3xl font-bold">{tool.name}</h1>
        <p role="status" className="text-muted-foreground">هذه الأداة متوقفة مؤقتاً لإعادة تطويرها؛ لا تتوفر للاستخدام حالياً.</p>
        <h2 className="text-xl font-semibold">أدوات متاحة الآن</h2>
        <div className="flex flex-wrap gap-3">
          <Button asChild><Link to="/tools/$slug" params={{ slug: "image-compressor" }}>ضغط وتحويل الصور</Link></Button>
          <Button asChild variant="outline"><Link to="/tools/$slug" params={{ slug: "pdf-merge" }}>دمج واستخراج صفحات PDF</Link></Button>
        </div>
      </main>
    );
  }
  const Component = toolRegistry[slug];
  if (slug === "pdf-editor") return <ToolErrorBoundary toolName={tool.name}><PdfEditor /></ToolErrorBoundary>;
  if (slug === "translator") return (
    <main className="max-w-5xl mx-auto px-4 md:px-6 py-10 space-y-7">
      <Link to="/" className="text-sm text-muted-foreground hover:text-primary">← جميع أدوات Justlator</Link>
      <header className="space-y-3">
        <h1 className="text-3xl md:text-4xl font-bold leading-relaxed">مترجم انجليزي عربي فوري مجاناً — الصق النص وانسخ الترجمة</h1>
        <p className="text-muted-foreground leading-relaxed">{tool.description}</p>
      </header>
      <section className="border-y border-border py-6" aria-label="مترجم انجليزي عربي فوري">
        {Component && <ToolErrorBoundary toolName={tool.name}><Component /></ToolErrorBoundary>}
      </section>
      <section className="space-y-4" aria-labelledby="translator-how-to">
        <h2 id="translator-how-to" className="text-2xl font-bold">كيف تترجم من الإنجليزية إلى العربية والعكس؟</h2>
        <ol className="list-decimal list-inside space-y-2 text-muted-foreground leading-loose">
          <li><strong className="text-foreground">اكتب النص أو الصقه:</strong> يكتشف المترجم اللغة ويختار الاتجاه تلقائياً، ويمكنك تبديل اللغتين يدوياً.</li>
          <li><strong className="text-foreground">اضغط «ترجم النص»:</strong> تتم الترجمة داخل متصفحك، ويُنزَّل محرك اللغة العام عند أول استخدام فقط.</li>
          <li><strong className="text-foreground">انسخ الترجمة أو نزّلها:</strong> استخدم الناتج مباشرة أو احفظه بصيغة TXT دون إنشاء حساب.</li>
        </ol>
      </section>
      <section className="space-y-3">
        <h2 className="text-2xl font-bold">ترجمة فورية مع بقاء النصوص على جهازك</h2>
        <p className="text-muted-foreground leading-loose">فتح ملف TXT اختياري وليس شرطاً للترجمة. الملف يُقرأ محلياً، والنص الملصق يُترجم داخل المتصفح دون إرساله إلى خدمة خارجية. أول استخدام يتطلب تنزيل حزمة اللغة العامة وقد يستغرق عدة دقائق؛ بعد تجهيزها يمكنك ترجمة النصوص مباشرة. الترجمة آلية، لذا راجع المعنى والمصطلحات المتخصصة قبل اعتمادها.</p>
        <Link to="/translate-arabic-english-offline" className="text-primary underline underline-offset-4">ترجمة عربي انجليزي بدون نت — متى تعمل وما حدودها؟</Link>
      </section>
    </main>
  );

  return (
    <ToolLayout slug={slug} title={tool.name} description={tool.description}>
      {Component ? (
        <ToolErrorBoundary toolName={tool.name}>
          <Component />
        </ToolErrorBoundary>
      ) : (
        <div className="text-muted-foreground">قريباً...</div>
      )}
    </ToolLayout>
  );
}
