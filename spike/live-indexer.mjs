// Can a throwaway discovery key be registered and watched on the live indexer?
// Uses random keys that never hold money.
import { performance } from "node:perf_hooks";
import "./node-wasm.mjs";
import { createUserKeyring, initSdk } from "@anomaorg/anoma-app-sdk";
import { toHex } from "@anomaorg/anoma-app-sdk/primitives";
await initSdk();
const base = "https://galileo.prod.heliax.app";
const k = createUserKeyring().discoveryKeyPair;
const sk = toHex(k.privateKey), pk = toHex(k.publicKey);
const call = async (label, path, init) => {
  const t = performance.now();
  try {
    const r = await fetch(base + path, { ...init, signal: AbortSignal.timeout(12000), headers: { "content-type": "application/json", origin: "http://localhost:5173" } });
    const body = (await r.text()).replaceAll(sk, "<key>").replaceAll(sk.slice(2), "<key>").slice(0, 400);
    console.log(label, r.status, Math.round(performance.now() - t) + "ms", "cors=" + r.headers.get("access-control-allow-origin"), body);
  } catch (e) { console.log(label, "ERROR", e.message, e.cause?.code ?? ""); }
};
await call("read before registering", "/tags/" + sk);
await call("register", "/add_key", { method: "POST", body: JSON.stringify({ public_key: pk, secret_key: sk }) });
await call("sync status", "/sync-status/" + sk);
await call("read after registering", "/tags/" + sk);
