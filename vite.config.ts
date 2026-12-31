import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // The SDK finds its WebAssembly file relative to its own URL, so it must not be pre-bundled.
  optimizeDeps: { exclude: ["@anomaorg/arm-bindings"] },
  // While developing, run `npm run relay` as well.
  server: { proxy: { "/api": "http://127.0.0.1:5180" } },
  test: { setupFiles: ["./test/node-wasm.ts"] },
});
