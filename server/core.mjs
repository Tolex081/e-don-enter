// Passes sealed messages between phones, and hands out the public list of AnomaPay notes.
// It cannot read the messages: the keys are only in the links the phones share.
// It can see internet addresses, times, and how many messages each mailbox gets.
import { createChain, chainTables, publicReaders } from "./chain.mjs";
import { createRates, ratesTable } from "./rates.mjs";

export const MAX_BODY = 64 * 1024;
const MAX_BLOB = 12 * 1024, MAX_CHANNELS = 1000, MAX_PER_CHANNEL = 2000, MAX_TOTAL = 200_000;
const KEEP_MS = 30 * 24 * 3600_000, PER_MINUTE = 600, PAGE = 500;
const isChannel = c => typeof c === "string" && /^[0-9a-f]{64}$/.test(c);
const reply = (status, body) => Response.json(body, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });

export function createApi({ db, readers = publicReaders(), perMinute = PER_MINUTE, getRates, keep, log }) {
  const chain = createChain({ db, ...readers, keep, log });
  const todaysRates = createRates({ db, getRates });
  let ready;
  const setUp = () => ready ??= db.batch([
    "CREATE TABLE IF NOT EXISTS mail (seq INTEGER PRIMARY KEY AUTOINCREMENT, channel TEXT NOT NULL, at INTEGER NOT NULL, blob TEXT NOT NULL)",
    "CREATE INDEX IF NOT EXISTS mail_channel ON mail (channel, seq)",
    { sql: "DELETE FROM mail WHERE at < ?", args: [Date.now() - KEEP_MS] },
    ratesTable,
    ...chainTables(readers.start),
  ], "write").catch(e => { ready = undefined; throw e; });

  let hits = new Map(), minute = 0;
  /** Online, each copy of this program counts for itself, so this is a brake and not a wall. */
  const tooMany = ip => {
    const now = Math.floor(Date.now() / 60_000);
    if (now !== minute) { minute = now; hits = new Map(); }
    hits.set(ip, (hits.get(ip) ?? 0) + 1);
    return hits.get(ip) > perMinute;
  };

  async function send({ channel, blob } = {}) {
    if (!isChannel(channel) || typeof blob !== "string" || !/^[\w-]+$/.test(blob) || blob.length > MAX_BLOB) return reply(400, { error: "Bad message" });
    const { rows: [n] } = await db.execute({
      sql: "SELECT (SELECT COUNT(*) FROM mail WHERE channel = ?) AS mine, (SELECT MAX(seq) FROM mail) - (SELECT MIN(seq) FROM mail) + 1 AS total", args: [channel] });
    if (n.mine >= MAX_PER_CHANNEL || (n.total ?? 0) >= MAX_TOTAL) return reply(507, { error: "Full" });
    const done = await db.execute({ sql: "INSERT INTO mail (channel, at, blob) VALUES (?, ?, ?)", args: [channel, Date.now(), blob] });
    return reply(200, { seq: Number(done.lastInsertRowid) });
  }

  async function read(data) {
    const after = data && typeof data.after === "object" && data.after;
    const wanted = after ? Object.entries(after) : null;
    if (!wanted || wanted.length > MAX_CHANNELS || !wanted.every(([c, s]) => isChannel(c) && Number.isSafeInteger(s) && s >= 0))
      return reply(400, { error: "Bad request" });
    // CROSS JOIN makes the database go mailbox by mailbox instead of reading everyone's messages.
    const { rows } = await db.execute({
      sql: `SELECT m.channel, m.seq, m.at, m.blob FROM json_each(?) j CROSS JOIN mail m INDEXED BY mail_channel
        ON m.channel = j.key AND m.seq > j.value ORDER BY m.seq LIMIT ?`, args: [JSON.stringify(after), PAGE] });
    const found = {};
    for (const { channel, seq, at, blob } of rows) (found[channel] ??= []).push({ seq, at, blob });
    return reply(200, { found, more: rows.length === PAGE });
  }

  async function notes(request) {
    const after = Number(new URL(request.url).searchParams.get("after"));
    if (!Number.isSafeInteger(after) || after < 0) return reply(400, { error: "Bad request" });
    await chain.fresh();
    return reply(200, await chain.after(after));
  }

  return {
    async handle(name, request, ip) {
      const method = name === "notes" || name === "rates" ? "GET" : "POST";
      if (request.method !== method) return reply(405, { error: `Use ${method}` });
      if (tooMany(ip)) return reply(429, { error: "Too many requests" });
      if (name === "notes") { await setUp(); return notes(request); }
      if (name === "rates") {
        await setUp();
        try { return reply(200, await todaysRates()); } catch { return reply(503, { error: "No rates right now" }); }
      }
      let data;
      try {
        const text = await request.text();
        if (text.length > MAX_BODY) return reply(400, { error: "Too large" });
        data = JSON.parse(text) ?? {};
      } catch { return reply(400, { error: "Bad request" }); }
      await setUp();
      return name === "send" ? send(data) : read(data);
    },
  };
}
