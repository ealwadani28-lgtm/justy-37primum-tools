
- File tools (images, PDF) process files in the browser only, never uploading them — privacy is the product promise.
- Tool discovery uses the explicit availability gate; retain the full catalogue for old URLs so temporarily paused tools are not deleted or rendered as working demos.
- PDF selection parsing is browser-safe and validates the entire range before processing, preventing silent partial output.
- Repaired widgets export self-contained escaped HTML through WidgetStudio; business workspaces handle user-supplied local records rather than live service integrations.
- PDF reading uses dynamically loaded PDF.js; pdf-lib exports untouched vectors and rasterizes edited pages so visible redaction cannot retain concealed original text.
- Offline support uses generated VitePWA at dist/client/sw.js and one guarded registration wrapper; only public HTML and hashed build assets are cached, never private data, file contents or API calls.
- Translation runs in a browser-only Web Worker using quantized bilingual models; cache public model assets only and never send or persist user text, so pasted text and optional TXT files share the same privacy guarantee.

- Large runtime binaries (translation ort-wasm) are excluded from PWA precache and cached on first use — workbox fails the build on files over the precache limit.
- Multi-file outputs (e.g. PDF split) download as one ZIP built in-browser with fflate; browsers block repeated programmatic downloads.
- Signature drawing uses one native raw-update stream (pointermove fallback), batched measured samples, and a temporary tip layer; commit the tip on release so export stays exact without midpoint latency or predicted ink.
