// Runs the whole app on one computer: the pages, and the same /api that Vercel runs when it is online.
import { createReadStream, mkdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createApi, MAX_BODY } from "./core.mjs";
import { openDb } from "./db.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".wasm": "application/wasm", ".woff2": "font/woff2" };
// One list of safety rules for both this server and Vercel.
const safety = Object.fromEntries(JSON.parse(readFileSync(join(here, "../vercel.json"), "utf8")).headers[0].headers.map(h => [h.key, h.value]));

export async function startServer({ port = 0, host = "127.0.0.1", file, dist = join(here, "../dist"), perMinute, trustProxy = false, readers, getRates } = {}) {
  const db = await openDb({ url: file ? pathToFileURL(file).href : ":memory:" });
  const api = createApi({ db, perMinute, readers, getRates });

  const reply = (res, status, body) => {
    res.writeHead(status, { ...safety, "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify(body));
  };
  const body = req => new Promise((resolve, reject) => {
    const parts = []; let size = 0;
    req.on("data", d => { size += d.length; if (size > MAX_BODY) { reject(new Error("too large")); req.destroy(); } else parts.push(d); });
    req.on("end", () => resolve(Buffer.concat(parts)));
    req.on("error", reject);
  });

  async function ask(req, res, name) {
    const ip = (trustProxy && String(req.headers["x-forwarded-for"] ?? "").split(",").at(-1).trim()) || req.socket.remoteAddress;
    let sent;
    try { sent = req.method === "GET" || req.method === "HEAD" ? undefined : await body(req); } catch { return; }
    const got = await api.handle(name, new Request(new URL(req.url, "http://localhost"), { method: req.method, body: sent }), ip);
    res.writeHead(got.status, { ...safety, ...Object.fromEntries(got.headers) });
    res.end(Buffer.from(await got.arrayBuffer()));
  }

  function page(req, res, path) {
    if (req.method !== "GET" && req.method !== "HEAD") return reply(res, 405, { error: "Use GET" });
    let target;
    try { target = normalize(join(dist, decodeURIComponent(/^\/(demo\/?)?$/.test(path) ? "/index.html" : path))); } catch { return reply(res, 400, { error: "Bad path" }); }
    const root = normalize(dist).replace(/[\\/]$/, "") + sep;
    let info;
    try { info = target.startsWith(root) ? statSync(target) : undefined; } catch { /* not there */ }
    if (!info?.isFile()) return reply(res, 404, { error: "Not found" });
    res.writeHead(200, {
      ...safety, "content-type": types[extname(target)] ?? "application/octet-stream", "content-length": info.size,
      "cache-control": path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
    });
    if (req.method === "HEAD") return res.end();
    createReadStream(target).pipe(res);
  }

  const server = createServer((req, res) => {
    const path = (req.url ?? "/").split("?")[0];
    const name = /^\/api\/(send|read|notes|rates)$/.exec(path)?.[1];
    Promise.resolve().then(() => (name ? ask(req, res, name) : page(req, res, path)))
      .catch(() => { if (!res.headersSent) reply(res, 500, { error: "Something went wrong" }); });
  });
  server.requestTimeout = 15_000;
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => resolve({
      url: `http://${host === "0.0.0.0" ? "localhost" : host}:${server.address().port}/`, port: server.address().port, db,
      close: () => { server.closeAllConnections(); return new Promise(r => server.close(() => { db.close(); r(); })); },
    }));
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) {
  const phones = process.argv.includes("--phones");
  mkdirSync(join(here, "data"), { recursive: true });
  const running = await startServer({
    port: Number(process.env.PORT ?? 5180), host: process.env.HOST ?? (phones ? "0.0.0.0" : "127.0.0.1"),
    file: join(here, "data/relay.db"), trustProxy: process.env.TRUST_PROXY === "1",
  });
  if (phones) {
    console.log("Open one of these on phones using the same Wi-Fi:");
    for (const list of Object.values(networkInterfaces())) for (const n of list ?? [])
      if (n.family === "IPv4" && !n.internal) console.log(`  http://${n.address}:${running.port}/demo/`);
  } else console.log(`E Don Enter is running at ${running.url}`);
}
