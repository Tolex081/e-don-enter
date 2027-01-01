// Used by the files in /api when the site is hosted on Vercel.
import { waitUntil } from "@vercel/functions";
import { createApi } from "./core.mjs";
import { openDb } from "./db.mjs";

let api;
export async function answer(name, request) {
  const url = process.env.TURSO_DATABASE_URL, authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url || !authToken) return Response.json({ error: "The database is not connected yet" }, { status: 503 });
  api ??= openDb({ url, authToken }).then(db => createApi({ db, keep: waitUntil, log: reason => console.warn("chain:", reason) })).catch(e => { api = undefined; throw e; });
  try {
    // Vercel sets this header itself, so a visitor cannot fake it.
    return await (await api).handle(name, request, request.headers.get("x-real-ip") ?? "unknown");
  } catch (e) {
    console.error(name, e instanceof Error ? e.message : "failed");
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
