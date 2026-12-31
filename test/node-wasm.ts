// Two things browsers do that Node does not: load the SDK's WebAssembly from a file address,
// and send "/api/..." to the server the page came from.
import { readFile } from "node:fs/promises";
import { vi } from "vitest";

const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url.startsWith("/")) return realFetch(new URL(url, process.env.RELAY_URL), init);
  if (!url.startsWith("file:")) return realFetch(input, init);
  return new Response(await readFile(new URL(url)), { headers: { "content-type": "application/wasm" } });
};

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k), clear: () => store.clear(),
});
