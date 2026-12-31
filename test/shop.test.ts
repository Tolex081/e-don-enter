import { initSdk } from "@anomaorg/anoma-app-sdk";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { startServer } from "../server/server.mjs";
import { claimSale, createShop, flush, joinShop, leaveSale, syncStaff } from "../src/shop";
import { TOKENS } from "../src/core/tokens";
import { demoPay } from "../src/pay/demo";
import { load } from "../src/store";

let relay: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => {
  relay = await startServer({ perMinute: 100_000 });
  process.env.RELAY_URL = relay.url;
  // The SDK takes its random numbers from window.crypto when there is a window.
  vi.stubGlobal("window", Object.assign(new EventTarget(), { crypto }));
  await initSdk();
});
afterAll(() => relay.close());

it("each sale gets a clean address and keeps it, even while the phone checks for updates", async () => {
  createShop("Ade Phones", "Musa");
  while (load("ede2:outbox").length) { await flush(); await new Promise(r => setTimeout(r, 5)); }
  await joinShop(load("ede2:owner")!.attendants[0]!.key, { shop: "Ade Phones", name: "Musa" });
  // Someone sends money to an address before any sale uses it.
  const early = load("ede2:staff")!.slots[3]!;
  await demoPay(early.address, TOKENS.USDT.address, 3n, 0);
  for (let n = 0; n < 19; n++) {
    let going = true;
    const checking = (async () => { while (going) await syncStaff(); })();
    const sale = await claimSale(1n, "USDT");
    going = false;
    expect(sale!.index, "a sale must not start on an address that already has money").not.toBe(early.index);
    await checking;
    const staff = load("ede2:staff")!;
    expect(staff.current).toBe(sale!.id);
    expect(staff.slots.map(s => s.index), `sale ${n + 1}`).toContain(sale!.index);
    leaveSale();
  }
  expect(await claimSale(1n, "USDT")).toBeNull();
});
