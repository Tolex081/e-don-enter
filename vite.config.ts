import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Share cards need a full web address, which only Vercel knows.
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
const shareCard = {
  name: "share-card",
  transformIndexHtml: () => (site ? [
    { tag: "meta", attrs: { property: "og:url", content: `${site}/` } },
    { tag: "meta", attrs: { property: "og:image", content: `${site}/share.png` } },
  ] : []),
};

export default defineConfig({
  plugins: [react(), shareCard],
  // Our safety rules only allow fonts that come as separate files.
  build: { assetsInlineLimit: file => (file.endsWith(".woff2") ? false : undefined) },
  // The SDK finds its WebAssembly file relative to its own URL, so it must not be pre-bundled.
  optimizeDeps: { exclude: ["@anomaorg/arm-bindings"] },
  // While developing, run `npm run relay` as well.
  server: { proxy: { "/api": "http://127.0.0.1:5180" } },
  test: { setupFiles: ["./test/node-wasm.ts"] },
});
