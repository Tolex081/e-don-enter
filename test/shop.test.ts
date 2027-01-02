import { initSdk } from "@anomaorg/anoma-app-sdk";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { startServer } from "../server/server.mjs";
import { claimSale, closeSale, createShop, flush, joinShop, leaveSale, openSale, parkSale, readInvite, restoreShop, stopAttendant, syncOwner, syncStaff } from "../src/shop";
import { foldSales } from "../src/core/sync";
import { TOKENS } from "../src/core/tokens";
import { demoPay } from "../src/pay/demo";
import { heard } from "../src/pay/hints";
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

it("a stopped attendant finishes the sale on screen, then can do nothing more", async () => {
  localStorage.clear();
  createShop("Ade Phones", "Musa");
  const sent = async () => { while (load("ede2:outbox").length) { await flush(); await new Promise(r => setTimeout(r, 5)); } };
  await sent();
  const { id, key } = load("ede2:owner")!.attendants[0]!;
  await joinShop(key, { shop: "Ade Phones", name: "Musa" });
  const sale = (await claimSale(5n, "USDT"))!;
  stopAttendant(id, true);
  await sent();
  await syncStaff();
  const staff = load("ede2:staff")!;
  expect(staff).toMatchObject({ stopped: true, current: sale.id, sales: [{ id: sale.id }] });
  expect(staff.slots.map(s => s.index), "only the address in use may stay on the phone").toEqual([sale.index]);
  closeSale(sale, true, 5n);
  leaveSale();
  await sent();
  expect(load("ede2:staff")).toMatchObject({ sales: [], slots: [] });
  expect(await claimSale(5n, "USDT")).toBeNull();
  await syncStaff();
  expect(load("ede2:staff")).toMatchObject({ sales: [], slots: [] });
  expect(await readInvite(key)).toBe("stopped");

  await syncOwner();
  const [old, fresh] = load("ede2:owner")!.attendants;
  expect(old).toMatchObject({ name: "Musa", stopped: true, sales: [{ id: sale.id, closed: { paid: true } }] });
  expect(fresh!.name).toBe("Musa");
  expect(fresh!.key).not.toBe(key);
  expect(fresh!.from[0], "a stopped phone's addresses must never be given out again").toBeGreaterThan(old!.from[0]!);
  expect(await readInvite(fresh!.key)).toEqual({ shop: "Ade Phones", name: "Musa" });

  const { master } = load("ede2:owner")!;
  localStorage.clear();
  await restoreShop(master);
  expect(load("ede2:owner")!.attendants.map(a => !!a.stopped)).toEqual([true, false]);
});

it("the owner ignores sales announced after the stop", () => {
  const sale = (id: string, index: number) => ({ t: "sale" as const, id, index, amount: "5", symbol: "USDT" as const, createdAt: 1 });
  expect(foldSales([], [sale("a", 1), { t: "stop" }, sale("b", 2), { t: "close", id: "a", paid: true, seen: "5" }]))
    .toMatchObject([{ id: "a", closed: { paid: true } }]);
});

it("a sale left waiting keeps its address while others are served, and is forgotten when it ends", async () => {
  localStorage.clear();
  createShop("Ade Phones", "Musa");
  const sent = async () => { while (load("ede2:outbox").length) { await flush(); await new Promise(r => setTimeout(r, 5)); } };
  await sent();
  await joinShop(load("ede2:owner")!.attendants[0]!.key, { shop: "Ade Phones", name: "Musa" });
  const held = () => load("ede2:staff")!.slots.map(s => s.index);
  const first = (await claimSale(5n, "USDT"))!;
  parkSale();
  expect(load("ede2:staff")).toMatchObject({ parked: [first.id] });
  expect(load("ede2:staff")!.current).toBeUndefined();
  const second = (await claimSale(6n, "USDT"))!;
  expect(second.index).not.toBe(first.index);
  closeSale(second, false, 0n);
  leaveSale();
  await sent();
  await syncStaff();
  expect(held(), "the waiting sale can still be checked").toContain(first.index);
  expect(held(), "a cancelled sale's address is dropped").not.toContain(second.index);
  openSale(first.id);
  expect(load("ede2:staff")).toMatchObject({ current: first.id, parked: [] });
  const address = load("ede2:staff")!.slots.find(s => s.index === first.index)!.address;
  closeSale(load("ede2:staff")!.sales.find(s => s.id === first.id)!, true, 5n);
  leaveSale();
  await sent();
  await syncStaff();
  expect(held()).not.toContain(first.index);
  expect([...await heard(address)], "old links learn that the sale is paid").toEqual(["paid"]);
});

it("stopping an attendant also drops the sales they left waiting", async () => {
  localStorage.clear();
  createShop("Ade Phones", "Musa");
  const sent = async () => { while (load("ede2:outbox").length) { await flush(); await new Promise(r => setTimeout(r, 5)); } };
  await sent();
  const { id, key } = load("ede2:owner")!.attendants[0]!;
  await joinShop(key, { shop: "Ade Phones", name: "Musa" });
  await claimSale(5n, "USDT");
  parkSale();
  stopAttendant(id);
  await sent();
  await syncStaff();
  expect(load("ede2:staff")).toMatchObject({ stopped: true, sales: [], slots: [] });
  expect(load("ede2:staff")!.parked).toBeUndefined();
});
