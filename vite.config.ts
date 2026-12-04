// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  vite: {
    plugins: [VitePWA({
      strategies: "generateSW",
      outDir: "dist/client",
      filename: "sw.js",
      injectRegister: null,
      registerType: "autoUpdate",
      devOptions: { enabled: false },
      manifest: false,
      workbox: {
        navigateFallback: null,
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        globPatterns: ["**/*.{js,mjs,css,png,woff,woff2,wasm}"],
        // The translation runtime wasm (~27 MB) is too large to precache; cache it on first use instead.
        globIgnores: ["**/ort-wasm*.wasm"],
        runtimeCaching: [{
          urlPattern: ({ url }) => url.origin === self.location.origin && /^\/assets\/ort-wasm[^/]*\.wasm$/.test(url.pathname),
          handler: "CacheFirst",
          options: { cacheName: "translation-runtime", expiration: { maxEntries: 4 }, cacheableResponse: { statuses: [200] } },
        }, {
          urlPattern: ({ request, url }) => request.mode === "navigate" && url.origin === self.location.origin && /^\/(?:$|tools\/[a-z0-9-]+\/?$|translate-arabic-english-offline\/?$|about\/?$|privacy\/?$|terms\/?$)/.test(url.pathname) && !url.pathname.startsWith("/~oauth"),
          handler: "NetworkFirst",
          options: { networkTimeoutSeconds: 4, cacheableResponse: { statuses: [200] } },
        }],
      },
    })],
  },
});
