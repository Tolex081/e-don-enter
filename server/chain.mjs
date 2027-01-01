// Copies every AnomaPay note on BNB Chain, for all shops alike, and hands the whole list to any phone.
// Phones try their own keys on the list, so this server never learns which payments belong to which shop.
import { createPublicClient, http, parseAbi } from "viem";
import { bsc } from "viem/chains";

const ADAPTER = "0x96F77C57a9fD3C3bD9fa249dEd3D81335BFD053b";
const OFFICIAL = "0xbcab4a348e091a47923a602d09d79077ff8a31f227355c9acdf628b6900db9f3";
/** Where reading begins, and AnomaPay's own count of notes at that block. Shops are newer than this. */
const START = { block: 142_589_377, count: 12_019 };
const STEP = 500, LEAP = 20_000, PIECE = 2000, RECENT = 9000, PAGE = 1000, REST_MS = 2500, PATIENCE_MS = 7000;
/** No single question may hold us up. Left alone, a busy service can ask to be tried again much later. */
const LIMIT_MS = 5000, TRIES = 3;
const abi = parseAbi([
  "function commitmentCount() view returns (uint256)",
  "event ActionExecuted(bytes32 actionTreeRoot, bytes32[] nullifiers, bytes32[] consumedLogicRefs, bytes32[] commitments, bytes32[] createdLogicRefs)",
  "event ResourcePayload(bytes32 indexed tag, uint256 index, bytes blob)",
]);
const events = abi.filter(x => x.type === "event");
const wait = ms => new Promise(r => setTimeout(r, ms));

const reader = url => {
  const c = createPublicClient({ chain: bsc, transport: http(url, { timeout: LIMIT_MS, retryCount: 0 }) });
  return {
    head: async () => { const b = await c.getBlock({ blockTag: "finalized" }); return { block: Number(b.number), at: Number(b.timestamp) * 1000 }; },
    count: async block => Number(await c.readContract({ address: ADAPTER, abi, functionName: "commitmentCount", blockNumber: BigInt(block) })),
    logs: (from, to) => c.getLogs({ address: ADAPTER, events, fromBlock: BigInt(from), toBlock: BigInt(to) }),
    timeOf: async block => Number((await c.getBlock({ blockNumber: BigInt(block) })).timestamp) * 1000,
  };
};
/** `near` is quick and answers about the last hour in one go, but knows nothing older. `deep` knows them all, with strict limits. */
export const publicReaders = () => ({
  near: reader("https://bsc-rpc.publicnode.com"),
  deep: [reader("https://56.rpc.thirdweb.com"), reader("https://bsc.api.pocket.network")],
});

/** Keeps notes that were really created by AnomaPay's payment program, and the marks left when a note is spent. */
export function rowsFrom(logs) {
  const made = new Set(), rows = [];
  let created = 0;
  for (const l of logs) if (l.eventName === "ActionExecuted") {
    created += l.args.commitments.length;
    l.args.commitments.forEach((tag, i) => { if (l.args.createdLogicRefs[i] === OFFICIAL) made.add(`${l.transactionHash}:${tag}`); });
  }
  for (const l of logs) {
    const base = { block: Number(l.blockNumber), tx: l.transactionHash, at: l.blockTimestamp ? Number(l.blockTimestamp) * 1000 : undefined };
    if (l.eventName === "ActionExecuted") for (const tag of l.args.nullifiers) rows.push({ ...base, key: `${l.transactionHash}:${l.logIndex}:${tag}`, tag, blob: null });
    else if (l.eventName === "ResourcePayload" && made.has(`${l.transactionHash}:${l.args.tag}`)) rows.push({ ...base, key: `${l.transactionHash}:${l.logIndex}`, tag: l.args.tag, blob: l.args.blob });
  }
  return { created, rows: rows.sort((a, b) => a.block - b.block) };
}

export const chainTables = (start = START) => [
  // `key` names one event, so two copies of this program can save the same list without doubling it.
  "CREATE TABLE IF NOT EXISTS chain_rows (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL UNIQUE, block INTEGER NOT NULL, tag TEXT NOT NULL, blob TEXT, tx TEXT NOT NULL, at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS chain_rows_block ON chain_rows (block, id)",
  "CREATE TABLE IF NOT EXISTS chain_upto (one INTEGER PRIMARY KEY CHECK (one = 1), block INTEGER NOT NULL, count INTEGER NOT NULL, at INTEGER)",
  { sql: "INSERT OR IGNORE INTO chain_upto VALUES (1, ?, ?, NULL)", args: [start.block, start.count] },
];
/** `at` is the time of the block we have read up to, or null while we are still catching up. */
const UPTO = "SELECT block, count, at FROM chain_upto", ROWS = "SELECT block, tag, blob, tx, at FROM chain_rows";

export function createChain({ db, near, deep, now = Date.now, rest = REST_MS, pause = 150, keep, log }) {
  const note = e => log?.(String(e?.details ?? e?.shortMessage ?? e?.message).slice(0, 200));
  async function first(services, ask) {
    for (let n = 1; n <= TRIES; n++) {
      for (const s of services) try { return await ask(s); } catch (e) { note(e); }
      if (n < TRIES) await wait(pause * 6 * n);
    }
    throw new Error("Every service refused");
  }

  /** Tries each service in turn until one gives as many notes as AnomaPay's contract says were made. */
  async function read(from, to, expected, recent) {
    for (const r of recent ? [near, ...deep] : deep) {
      const step = r === near ? RECENT : STEP;
      try {
        const logs = [];
        for (let f = from; f <= to; f += step) {
          // If this service refuses one part, another may have it. The count below catches anything missed.
          logs.push(...await first(r === near ? [near] : [r, ...deep.filter(s => s !== r)], s => s.logs(f, Math.min(f + step - 1, to))));
          if (f + step <= to) await wait(pause);
        }
        const { created, rows } = rowsFrom(logs);
        if (created !== expected) continue;
        const times = new Map();
        for (const row of rows) if (!row.at) {
          if (!times.has(row.block)) times.set(row.block, await r.timeOf(row.block));
          row.at = times.get(row.block);
        }
        return rows;
      } catch (e) { note(e); }
    }
    throw new Error("No service gave the full list");
  }

  const countAt = block => first(deep, s => s.count(block));
  const newest = () => first([near, ...deep], async s => { const head = await s.head(); return { head, total: await s.count(head.block) }; });

  async function refresh() {
    const { head, total } = await newest();
    let { rows: [at] } = await db.execute(UPTO);
    if (head.block < at.block) return; // This service is behind. Ask again later.
    while (at.block < head.block) {
      // Nothing new means nothing to search for, however long we were away.
      // Otherwise leap over quiet stretches, and read busy ones in small pieces that are each saved.
      let to = head.block, count = total;
      if (head.block - at.block > RECENT) for (const size of [LEAP, PIECE]) if (count !== at.count && to > at.block + size) {
        to = at.block + size;
        count = await countAt(to);
      }
      const rows = count === at.count ? [] : await read(at.block + 1, to, count - at.count, head.block - at.block <= RECENT);
      // All or nothing, so nobody is told we have read a block before its notes are saved.
      await db.batch([
        ...rows.map(r => ({ sql: "INSERT OR IGNORE INTO chain_rows (key, block, tag, blob, tx, at) VALUES (?, ?, ?, ?, ?, ?)", args: [r.key, r.block, r.tag, r.blob, r.tx, r.at] })),
        { sql: "UPDATE chain_upto SET block = ?, count = ?, at = ? WHERE block < ?", args: [to, count, to === head.block ? head.at : null, to] },
      ], "write");
      at = { block: to, count };
    }
  }

  let running, tried = 0;
  /** Looks for news, unless we just did. Only phones asking makes this happen, so an idle server asks for nothing. */
  async function fresh() {
    if (!running && now() - tried >= rest) {
      tried = now();
      running = refresh().catch(note).finally(() => { running = undefined; });
      // Some hosts freeze us once we answer. This asks for time to finish.
      keep?.(running);
    }
    if (running) await Promise.race([running, wait(PATIENCE_MS)]);
  }

  return {
    fresh,
    /** `age` is how old our view of the chain is, in milliseconds. Null means we have not caught up yet. */
    async after(block) {
      let [{ rows: [{ block: upTo, at }] }, { rows }] = await db.batch([UPTO, { sql: `${ROWS} WHERE block > ? ORDER BY block, id LIMIT ?`, args: [block, PAGE + 1] }], "read");
      const more = rows.length > PAGE;
      if (more) {
        // Never split a block between two pages, because phones remember how far they got by block.
        const last = rows.at(-1).block, whole = rows.filter(r => r.block < last);
        upTo = whole.length ? last - 1 : last;
        rows = whole.length ? whole : (await db.execute({ sql: `${ROWS} WHERE block = ? ORDER BY id`, args: [last] })).rows;
      }
      return {
        rows: rows.map(({ block, tag, blob, tx, at }) => ({ block, tag, blob, tx, at })), upTo, more,
        age: at === null ? null : Math.max(0, now() - at),
      };
    },
  };
}
