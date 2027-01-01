// The real-money path, from BNB Chain's events to a payment on a phone. No real money is used:
// the blockchain here is a stand-in, but the notes are sealed and checked exactly like real ones.
import { Ciphertext, PublicKey, ResourceWithLabel, SecretKey } from "@anomaorg/arm-bindings";
import { createUserKeyring, decodePayAddress, encodePayAddress, extractUserPublicKeys, initSdk } from "@anomaorg/anoma-app-sdk";
import { toHex } from "@anomaorg/anoma-app-sdk/primitives";
import bs58 from "bs58";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { chainTables, createChain } from "../server/chain.mjs";
import { createApi } from "../server/core.mjs";
import { openDb } from "../server/db.mjs";
import { answer } from "../server/online.mjs";
import { startServer, type Log, type Reader } from "../server/server.mjs";
import { mailboxKey, ownerSlot, saleKeyring, saleSeed, watchSlot } from "../src/core/keys";
import { TOKENS } from "../src/core/tokens";
import { secretFrom, wordsOf } from "../src/core/words";
import { claimLink, payLink } from "../src/pay/anomapay";
import { plaintext } from "../src/pay/demo";
import { LIVE_TRUSTED, liveSource, openNote } from "../src/pay/live";
import { addAttendant, createShop, flush, restoreShop, syncOwner } from "../src/shop";
import { load } from "../src/store";
import real from "./real-events.json";

const master = `0x${"5a".repeat(16)}` as const;
const START = { block: 1000, count: 50 };
const hash = (n: number) => `0x${n.toString(16).padStart(64, "0")}`;

/** A pretend BNB Chain. */
const chain = { block: 0, logs: [] as Log[], clock: 0, lose: false, down: false, asked: 0 };
const made = (block: number) => chain.logs.filter(l => l.eventName === "ActionExecuted" && Number(l.blockNumber) <= block)
  .reduce((n, l) => n + l.args.commitments.length, START.count);
const reader = (loses: () => boolean): Reader => ({
  head: async () => { if (chain.down) throw new Error("down"); return { block: chain.block, at: chain.clock }; },
  count: async b => made(b),
  logs: async (from, to) => {
    chain.asked++;
    return loses() ? [] : chain.logs.filter(l => Number(l.blockNumber) >= from && Number(l.blockNumber) <= to);
  },
  timeOf: async () => chain.clock,
});

function sealed(address: string, amount: bigint, o: { token?: string; logicRef?: string; spender?: string } = {}) {
  const to = decodePayAddress(address);
  const plain = plaintext(amount, o.token ?? TOKENS.USDT.address, to,
    { ...(o.logicRef && { logicRef: o.logicRef }), ...(o.spender && { spender: decodePayAddress(o.spender) }) }, LIVE_TRUSTED);
  const seal = (key: PublicKey) => new Uint8Array(Ciphertext.encrypt(plain, key, SecretKey.random()).inner());
  // Seal it once more to a spare key, to learn the fingerprint the blockchain would record.
  const spare = createUserKeyring().encryptionKeyPair;
  const commitment = ResourceWithLabel.fromEncrypted(seal(new PublicKey(spare.publicKey)), spare.privateKey).resource().commitment().toHex();
  const blob = toHex(seal(new PublicKey(to.encryptionPublicKey)));
  return { blob, tag: `0x${commitment.replace(/^0x/, "")}` };
}
let txs = 1, logs = 1;
function mine(notes: { tag: string; blob: string }[], o: { spent?: string[]; logic?: string; recorded?: string[] } = {}) {
  const tx = hash(txs++), base = { blockNumber: BigInt(++chain.block), blockTimestamp: BigInt(Math.floor(chain.clock / 1000)), transactionHash: tx };
  const commitments = o.recorded ?? notes.map(n => n.tag);
  chain.logs.push(...notes.map((n): Log => ({ ...base, logIndex: logs++, eventName: "ResourcePayload", args: { tag: n.tag, index: 0n, blob: n.blob } })),
    { ...base, logIndex: logs++, eventName: "ActionExecuted", args: { nullifiers: o.spent ?? [], commitments, createdLogicRefs: commitments.map(() => o.logic ?? LIVE_TRUSTED.logicRef) } });
}

let server: Awaited<ReturnType<typeof startServer>>;
const restart = async () => {
  await server?.close();
  server = await startServer({ perMinute: 100_000, readers: { near: reader(() => chain.lose), deep: [reader(() => chain.lose)], start: START, rest: 0, pause: 0 } });
  process.env.RELAY_URL = server.url;
};
beforeAll(async () => { vi.stubGlobal("window", Object.assign(new EventTarget(), { crypto })); await initSdk(); });
beforeEach(async () => {
  Object.assign(chain, { block: 1000, logs: [], clock: Date.now(), lose: false, down: false, asked: 0 });
  localStorage.clear();
  await restart();
});
afterAll(() => server.close());

const amounts = async (index = 1) => (await liveSource.payments([watchSlot(master, index)]))[0]!.map(p => p.amount);

it("a real payment shows on the right sale only, with the exact amount", async () => {
  mine([sealed(watchSlot(master, 1).address, 25n * 10n ** 18n)]);
  const [one, two] = await liveSource.payments([watchSlot(master, 1), watchSlot(master, 2)]);
  expect(one).toMatchObject([{ amount: 25n * 10n ** 18n, chainId: 56, settled: true }]);
  expect(one![0]!.token.toLowerCase()).toBe(TOKENS.USDT.address);
  expect(two).toEqual([]);
});

it("a second part of the money is added to the first, and is still there after reopening the app", async () => {
  mine([sealed(watchSlot(master, 1).address, 20n)]);
  expect(await amounts()).toEqual([20n]);
  mine([sealed(watchSlot(master, 1).address, 5n)]);
  expect(await amounts()).toEqual([20n, 5n]);
  await restart(); // The server lost its copy and reads the blockchain again.
  expect(await amounts()).toEqual([20n, 5n]);
});

it("ignores every kind of false note", async () => {
  const { address } = watchSlot(master, 1), cheat = encodePayAddress(extractUserPublicKeys(createUserKeyring()));
  mine([sealed(address, 9n, { spender: cheat })]); // The shop can read it, but only the cheat can spend it.
  mine([sealed(address, 9n, { logicRef: hash(7) })]); // Made by another program.
  mine([sealed(address, 9n)], { logic: hash(7) }); // The blockchain says another program made it.
  mine([sealed(address, 9n)], { recorded: [hash(8)] }); // The note was never recorded as created.
  const genuine = sealed(address, 1n);
  mine([{ tag: genuine.tag, blob: sealed(address, 9n).blob }]); // The amount doesn't match what was recorded.
  expect(await amounts()).toEqual([]);
  mine([genuine]);
  mine([genuine]); // The same note again is not more money.
  expect(await amounts()).toEqual([1n]);
});

it("says it can't check, instead of 'nothing yet', when it may have missed something", async () => {
  mine([sealed(watchSlot(master, 1).address, 5n)]);
  chain.lose = true; // The service hides the note, but AnomaPay's counter gives it away.
  await expect(amounts()).rejects.toThrow();
  chain.lose = false;
  expect(await amounts()).toEqual([5n]);
  chain.down = true;
  chain.clock -= 60_000;
  await restart();
  await expect(amounts()).rejects.toThrow();
  chain.down = false; // Back, but its newest block is a minute old.
  await expect(amounts()).rejects.toThrow();
});

it("catches up after a long time away, and does not search when nothing is new", async () => {
  chain.block = 1000 + 3_000_000;
  expect(await amounts()).toEqual([]);
  expect(chain.asked).toBe(0);
  mine([sealed(watchSlot(master, 1).address, 5n)]);
  chain.block += 90_000;
  expect(await amounts()).toEqual([5n]);
  expect(chain.asked).toBeLessThan(25);
});

it("keeps what it has read when the host stops it halfway, and carries on from there", async () => {
  for (let n = 1; n <= 6; n++) { mine([sealed(watchSlot(master, n).address, BigInt(n))]); chain.block += 5000; }
  const db = await openDb({ url: ":memory:" });
  await db.batch(chainTables(START), "write");
  let left = 10; // Only this many searches before the host gives up, each time it wakes us.
  const tired: Reader = { ...reader(() => false), logs: async (a, b) => { if (left-- <= 0) throw new Error("frozen"); return reader(() => false).logs(a, b); } };
  const reached: number[] = [];
  for (let wake = 0; wake < 6; wake++) {
    left = 10;
    let kept: Promise<unknown> | undefined;
    const copy = createChain({ db, near: { ...tired }, deep: [tired], rest: 0, pause: 0, keep: work => { kept = work; } });
    await copy.fresh();
    expect(kept, "the host must be asked for time to finish").toBeInstanceOf(Promise);
    reached.push((await copy.after(0)).upTo);
  }
  expect(reached[1]).toBeGreaterThan(reached[0]!);
  expect(reached.at(-1)).toBe(chain.block);
  expect((await db.execute("SELECT blob FROM chain_rows WHERE blob IS NOT NULL")).rows).toHaveLength(6);
});

it("shows the owner, but not the attendant, when money has been collected", async () => {
  const note = sealed(watchSlot(master, 1).address, 5n);
  mine([note]);
  const slot = ownerSlot(master, 1);
  const before = (await liveSource.payments([slot]))[0]![0]!;
  expect(before.collected).toBeUndefined();
  const { spentTag } = load("ede2:seen")[`owner:${slot.address}`]!.payments[0]!;
  mine([], { spent: [spentTag!], recorded: [hash(9)] });
  expect((await liveSource.payments([slot]))[0]).toMatchObject([{ amount: 5n, collected: true }]);
  expect((await liveSource.payments([watchSlot(master, 1)]))[0]).toMatchObject([{ amount: 5n }]);
  expect(JSON.stringify(load("ede2:seen")[slot.address])).not.toContain("spentTag");
});

it("two copies of the server sharing one database never double a payment", async () => {
  mine([sealed(watchSlot(master, 1).address, 5n)]);
  const readers = { near: reader(() => false), deep: [], start: START, rest: 0, pause: 0 };
  const copies = [createApi({ db: server.db, readers }), createApi({ db: server.db, readers })];
  const ask = () => new Request("http://x/api/notes?after=0");
  await Promise.all(copies.map(api => api.handle("notes", ask(), "a")));
  mine([sealed(watchSlot(master, 1).address, 6n)]);
  const pages = await Promise.all(copies.map(async api => (await api.handle("notes", ask(), "a")).json()));
  for (const p of pages) expect(p.rows).toHaveLength(2);
  expect(await amounts()).toEqual([5n, 6n]);
});

it("hands over a long list in pages, and never splits a block", async () => {
  chain.block = 2000;
  await liveSource.payments([watchSlot(master, 1)]);
  await server.db.batch(Array.from({ length: 2500 }, (_, i) => ({
    sql: "INSERT INTO chain_rows (key, block, tag, blob, tx, at) VALUES (?, ?, ?, NULL, 't', 1)", args: [`k${i}`, 1 + Math.floor(i / 300), `${i}`] })), "write");
  const got: string[] = [];
  for (let after = 0, more = true; more;) {
    const p = await (await fetch(`${server.url}api/notes?after=${after}`)).json() as { rows: { tag: string }[]; upTo: number; more: boolean };
    got.push(...p.rows.map(r => r.tag)); after = p.upTo; more = p.more;
  }
  expect(got).toEqual(Array.from({ length: 2500 }, (_, i) => `${i}`));
});

it("online, says so clearly when the database is not connected", async () => {
  vi.stubEnv("TURSO_DATABASE_URL", "");
  expect((await answer("notes", new Request("http://x/api/notes?after=0"))).status).toBe(503);
  vi.unstubAllEnvs();
});

it("reads real AnomaPay events from BNB Chain", async () => {
  chain.logs = real as Log[];
  chain.block = Number(real.at(-1)!.blockNumber) + 1000;
  expect(await amounts()).toEqual([]); // They are other people's.
  const page = await (await fetch(`${server.url}api/notes?after=0`)).json() as { rows: { blob: string | null; tag: string }[] };
  const notes = page.rows.filter(r => r.blob);
  expect(notes).toHaveLength(7);
  for (const row of notes) expect(await openNote(row as never, watchSlot(master, 1))).toBeNull();
});

it("makes AnomaPay links for the right address, amount and sale", () => {
  const { address } = watchSlot(master, 4);
  const packed = bs58.decode(payLink({ address, symbol: "USDT", due: 1234567n * 10n ** 15n }).split("/pay/")[1]!);
  expect(bs58.encode(packed.slice(0, 135))).toBe(address); // The same split AnomaPay's app makes.
  expect(new TextDecoder().decode(packed.slice(135))).toBe("bsc:usdt|1234.567");
  // AnomaPay's claim page turns the link's secret into a keyring this way.
  const claimed = createUserKeyring(Uint8Array.from(bs58.decode(claimLink(master, 4).split("/claim/")[1]!)));
  expect(encodePayAddress(extractUserPublicKeys(claimed))).toBe(address);
  expect(createUserKeyring(Uint8Array.from(saleSeed(master, 4)))).toEqual(saleKeyring(master, 4));
});

it("brings a shop back from its 12 words", async () => {
  createShop("Ade Phones", "Musa");
  addAttendant("Chidi");
  while (load("ede2:outbox").length) { await flush(); await new Promise(r => setTimeout(r, 5)); }
  const before = load("ede2:owner")!;
  localStorage.clear();
  await restoreShop(before.master);
  await syncOwner();
  const after = load("ede2:owner")!;
  expect({ shop: after.shop, next: after.nextIndex, who: after.attendants.map(a => [a.name, a.key, a.from]) })
    .toEqual({ shop: before.shop, next: before.nextIndex, who: before.attendants.map(a => [a.name, a.key, a.from]) });
  const words = wordsOf(master);
  expect(words).toHaveLength(12);
  expect(secretFrom(` ${words.join("  ").toUpperCase()}\n`)).toBe(master);
  expect(secretFrom([...words.slice(1), words[0]].join(" "))).not.toBe(master);
  expect(secretFrom("hello world")).toBeNull();
  expect(mailboxKey(master, 0)).not.toBe(mailboxKey(master, 1));
});
