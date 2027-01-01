import { initSdk } from "@anomaorg/anoma-app-sdk";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { startServer } from "../server/server.mjs";
import { watchSlot } from "../src/core/keys";
import { CURRENCIES, parseRate, rateNow, showPrice, todaysRates, toToken } from "../src/core/price";
import { decodeRequest, encodeRequest } from "../src/core/request";
import { foldPricing, readMsg } from "../src/core/sync";

const given = vi.fn();
let relay: Awaited<ReturnType<typeof startServer>>;
const realFetch = globalThis.fetch;
beforeAll(async () => {
  relay = await startServer({ getRates: given });
  await initSdk();
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => realFetch(new URL(url, relay.url), init));
});
afterAll(async () => { vi.unstubAllGlobals(); await relay.close(); });

it("never asks for less than the price, and never for a cent too much", () => {
  for (const rate of ["1388.94", "1,450", "0.92", "15.3307", "26250"]) for (const price of [1n, 99n, 100n, 1_500_000n, 123_456_789n]) {
    const r = parseRate(rate)!, units = toToken(price, r, 18), cent = 10n ** 16n;
    expect(units % cent).toBe(0n);
    expect((units / cent) * r >= price * 1_000_000n, `${price} at ${rate}`).toBe(true);
    expect((units / cent - 1n) * r < price * 1_000_000n, `${price} at ${rate}`).toBe(true);
  }
  expect(toToken(1_500_000n, parseRate("1388.94")!, 18)).toBe(1080n * 10n ** 16n);
});
it("reads rates strictly", () => {
  for (const bad of ["", "0", "-5", "1,45", "1.2.3", "1e5", "abc", "0.0000001"]) expect(parseRate(bad), bad).toBeNull();
  expect(parseRate("1,450")).toBe(1_450_000_000n);
});
it("every currency on the list can be shown", () => {
  for (const code of Object.keys(CURRENCIES)) expect(showPrice({ code, amount: "1500050" }), code).toMatch(/15,000\.50/);
  expect(showPrice({ code: "NGN", amount: "1500000" })).toBe("₦15,000");
});
it("the shop's own rate wins over today's", () => {
  expect(rateNow({ code: "NGN", rate: "1,450" }, { at: 0, rates: { NGN: 1388.94 } })).toBe("1,450");
  expect(rateNow({ code: "NGN" })).toBeNull();
});

it("asks the rate service once, and refuses rates that are too old", async () => {
  given.mockRejectedValueOnce(new Error("down"));
  await expect(todaysRates()).rejects.toThrow();
  given.mockResolvedValue({ at: Date.now(), rates: { NGN: 1388.94, BAD: -1, toolong: 3 } });
  expect((await todaysRates()).rates).toEqual({ NGN: 1388.94 });
  await todaysRates();
  expect(given).toHaveBeenCalledTimes(2);
  vi.stubGlobal("fetch", async () => Response.json({ at: Date.now() - 4 * 86_400_000, rates: { NGN: 1 } }));
  await expect(todaysRates()).rejects.toThrow("too old");
});

it("messages and links with a bad price are handled safely", () => {
  const sale = { t: "sale", id: "a", index: 1, amount: "5", symbol: "USDT", createdAt: 1 };
  expect(readMsg({ ...sale, price: { code: "NGN", amount: "1500000" } })).toMatchObject({ price: { code: "NGN", amount: "1500000" } });
  for (const price of [null, 3, { code: "XXX", amount: "1" }, { code: "NGN", amount: "-1" }, { code: "constructor", amount: "1" }])
    expect(readMsg({ ...sale, price })).toEqual(sale);
  for (const bad of [{ code: "XXX" }, { code: "NGN", rate: "0" }, { code: "NGN", rate: 5 }]) expect(readMsg({ t: "pricing", ...bad })).toBeNull();
  expect(foldPricing([{ t: "pricing", code: "NGN", rate: "1450" }, { t: "pricing", code: "GHS" }])).toEqual({ code: "GHS" });
  expect(foldPricing([{ t: "pricing", code: "NGN" }, { t: "pricing" }])).toBeUndefined();

  const request = { address: watchSlot(`0x${"07".repeat(32)}`, 1).address, symbol: "USDT" as const, due: 5n, expires: 1_800_000_000_000, shop: "Ade / Sons", price: { code: "NGN", amount: "1500000" } };
  const link = encodeRequest(request);
  expect(decodeRequest(link)).toEqual(request);
  for (const bad of [link.replace("NGN", "XXX"), link.replace("/1500000", "/0"), link.replace("/1500000", "")]) expect(decodeRequest(bad), bad).toBeNull();
});
