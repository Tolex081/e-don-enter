import { initSdk, extractUserPublicKeys } from "@anomaorg/anoma-app-sdk";
import { request } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startServer } from "../server/server.mjs";
import { checkSale } from "../src/core/check";
import { planGather } from "../src/core/gather";
import { saleKeyring, watchSlot } from "../src/core/keys";
import { decodeRequest, encodeRequest } from "../src/core/request";
import { BNB_CHAIN, TOKENS } from "../src/core/tokens";
import { demoPay, demoSource, OFFLINE_KEY } from "../src/pay/demo";
import { channelOf, newKey, poll, post, seal } from "../src/pay/relay";

// fetch tidies "../" away before sending, so this sends the path exactly as an attacker would.
const rawStatus = (port: number, path: string) => new Promise<number>((resolve, reject) =>
  request({ port, host: "127.0.0.1", path }, r => { r.resume(); resolve(r.statusCode ?? 0); }).on("error", reject).end());

const master = `0x${"07".repeat(32)}` as const;
let relay: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => {
  relay = await startServer();
  process.env.RELAY_URL = relay.url;
  await initSdk();
});
afterAll(() => relay.close());
let next = 1;
const fresh = () => watchSlot(master, next++);
const units = 25n * 10n ** 18n;

describe("payments through the relay", () => {
  it("each phone reads its own sale and no other", async () => {
    const one = fresh(), two = fresh();
    await demoPay(one.address, TOKENS.USDT.address, units, 0);
    const [a, b] = await demoSource.payments([one, two]);
    const expected = { amount: units, token: TOKENS.USDT.address, chainId: BNB_CHAIN };
    expect(checkSale(expected, a!).kind).toBe("paid");
    expect(b).toEqual([]);
  });
  it("a lost connection is an error, not an empty answer", async () => {
    localStorage.setItem(OFFLINE_KEY, "1");
    await expect(demoSource.payments([fresh()])).rejects.toThrow();
    localStorage.removeItem(OFFLINE_KEY);
  });
  it("money locked to the customer's own key does not count", async () => {
    const slot = fresh(), thief = extractUserPublicKeys(saleKeyring(`0x${"09".repeat(32)}`, 1));
    await demoPay(slot.address, TOKENS.USDT.address, units, 0, { spender: thief });
    expect(await demoSource.payments([slot])).toEqual([[]]);
  });
  it("a note from another payment program does not count", async () => {
    const slot = fresh();
    await demoPay(slot.address, TOKENS.USDT.address, units, 0, { logicRef: "0x" + "02".repeat(32) });
    expect(await demoSource.payments([slot])).toEqual([[]]);
  });
});

describe("the relay", () => {
  const c = (n: number) => n.toString(16).padStart(64, "0");
  const ask = (path: string, body: unknown, method = "POST") =>
    fetch(path, { method, ...(method === "POST" ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}) });
  it("stores only what it is given, and never a readable name or amount", async () => {
    const key = newKey();
    await post(channelOf(key), seal(key, { t: "hello", shop: "SecretShopName", name: "Musa" }));
    const stored = JSON.stringify((await relay.db.execute("SELECT * FROM mail")).rows);
    expect(stored).toContain(channelOf(key));
    for (const word of ["SecretShopName", "Musa", key, TOKENS.USDT.address.slice(2)]) expect(stored).not.toContain(word);
  });
  it("keeps the order and returns only what is new", async () => {
    for (const b of ["a", "b", "c"]) await ask("/api/send", { channel: c(1), blob: b });
    const all = (await (await ask("/api/read", { after: { [c(1)]: 0 } })).json()).found[c(1)];
    expect(all.map((e: { blob: string }) => e.blob)).toEqual(["a", "b", "c"]);
    const rest = await (await ask("/api/read", { after: { [c(1)]: all[1].seq } })).json();
    expect(rest.found[c(1)]).toHaveLength(1);
  });
  it("hands over a long list in pages without losing any", async () => {
    await relay.db.batch(Array.from({ length: 700 }, (_, i) =>
      ({ sql: "INSERT INTO mail (channel, at, blob) VALUES (?, ?, 'x')", args: [c(i < 600 ? 7 : 8), Date.now()] })), "write");
    const [a, b] = await poll([c(7), c(8)]);
    expect([a!.length, b!.length]).toEqual([600, 100]);
  });
  it("refuses bad requests", async () => {
    for (const bad of ["{", "null", {}, { channel: "x", blob: "a" }, { channel: c(2), blob: "" }, { channel: c(2), blob: "a b" }, { channel: c(2), blob: "a".repeat(13_000) }])
      expect((await ask("/api/send", bad)).status).toBe(400);
    for (const bad of [{}, { after: { x: 0 } }, { after: { [c(2)]: -1 } }, { after: { [c(2)]: "0 OR 1=1" } }])
      expect((await ask("/api/read", bad)).status).toBe(400);
    expect((await ask("/api/send", null, "GET")).status).toBe(405);
  });
  it("does not serve files outside the app", async () => {
    for (const path of ["/../server/server.mjs", "/%2e%2e/%2e%2e/server/server.mjs", "/..%5c..%5cserver%5cserver.mjs", "/%", "/nothing"])
      expect([400, 404]).toContain(await rawStatus(relay.port, path));
  });
  it("slows down anyone sending too much", async () => {
    const small = await startServer({ perMinute: 3 });
    const codes = [];
    for (let i = 0; i < 5; i++) codes.push((await fetch(small.url + "api/read", { method: "POST", body: '{"after":{}}' })).status);
    await small.close();
    expect(codes).toEqual([200, 200, 200, 429, 429]);
  });
});

describe("payment links", () => {
  const good = () => ({ address: watchSlot(master, 1).address, symbol: "USDT" as const, due: 25n * 10n ** 18n, expires: 1798700000000, shop: "Adé & Sons / Phones" });
  it("survive being scanned", () => expect(decodeRequest(encodeRequest(good()))).toEqual(good()));
  it("are refused when damaged", () => {
    const g = good(), link = encodeRequest(g);
    const a = g.address;
    for (const bad of ["#/pay", "#/pay/x/USDT/1/1798700000000/A", link.replace("USDT", "toString"), link.replace("USDT", "NGN"),
      link.replace(`/${g.due}/`, "/0/"), link.replace(`/${g.due}/`, "/-5/"), link.replace(a, (a[0] === "A" ? "B" : "A") + a.slice(1)),
      link.split("/").slice(0, -1).join("/"), link + "%"]) expect(decodeRequest(bad), bad).toBeNull();
  });
});

describe("gathering fees", () => {
  const p = (...n: bigint[]) => n.map((amount, i) => ({ id: String(i), amount }));
  it("nothing to gather", () => expect(planGather([], () => 1n)).toBeNull());
  it("adds up and takes the fee", () => expect(planGather(p(60n, 40n), () => 5n)).toEqual({ ids: ["0", "1"], gross: 100n, fee: 5n, net: 95n, worth: "ok" }));
  it("warns when the fee is over a tenth", () => {
    expect(planGather(p(100n), () => 10n)!.worth).toBe("ok");
    expect(planGather(p(100n), () => 11n)!.worth).toBe("costly");
  });
  it("blocks when the fee takes everything", () => {
    expect(planGather(p(5n), () => 5n)).toMatchObject({ net: 0n, worth: "pointless" });
    expect(planGather(p(5n), () => 9n)).toMatchObject({ net: 0n, worth: "pointless" });
  });
});
