import { initSdk } from "@anomaorg/anoma-app-sdk";
import { toHex } from "@anomaorg/anoma-app-sdk/primitives";
import { beforeAll, describe, expect, it } from "vitest";
import { newMasterSecret, packSlots, saleKeyring, unpackSlots, watchSlot } from "../src/core/keys";
import { foldSales, foldSlots, readMsg, slotsMsg, type Msg } from "../src/core/sync";
import { newKey, seal, unseal } from "../src/pay/relay";

beforeAll(() => initSdk());
const master = `0x${"07".repeat(32)}` as const;
const slots = () => [1, 2, 3].map(i => watchSlot(master, i));

describe("what an attendant's phone is given", () => {
  it("arrives complete", () => expect(unpackSlots(packSlots(slots()))).toEqual(slots()));
  it("is refused when damaged", () => {
    const t = packSlots(slots());
    for (const bad of ["", "x", t.slice(0, -7), "%%%"]) expect(unpackSlots(bad)).toBeNull();
  });
  it("never contains the master secret or a spending key", () => {
    const raw = Buffer.from(packSlots(slots()), "base64url").toString("hex");
    const k = saleKeyring(master, 1);
    for (const secret of [master, toHex(k.authorityKeyPair.privateKey), toHex(k.nullifierKeyPair.nk), toHex(k.storageKey)])
      expect(raw).not.toContain(secret.slice(2));
    expect(raw).toContain(watchSlot(master, 1).encryption.slice(2)); // proves the search above can find a key
  });
  it("comes from a master secret unique to each shop", () => expect(newMasterSecret()).not.toBe(newMasterSecret()));
});

describe("sealed messages", () => {
  const key = newKey(), msg = { t: "hello", shop: "Adé Phones", name: "Musa" };
  it("open only with the right key", () => {
    expect(unseal(key, seal(key, msg))).toEqual(msg);
    expect(unseal(newKey(), seal(key, msg))).toBeUndefined();
  });
  it("are refused if one character is changed", () => {
    const s = seal(key, msg);
    for (const i of [0, 40, s.length - 5]) expect(unseal(key, s.slice(0, i) + (s[i] === "A" ? "B" : "A") + s.slice(i + 1))).toBeUndefined();
  });
  it("do not show the amount by their length", () => {
    const sale = (amount: string) => seal(key, { t: "sale", id: "a".repeat(32), index: 1, amount, symbol: "USDT", createdAt: 1 });
    expect(sale("1").length).toBe(sale("999999000000000000000000").length);
  });
});

describe("messages between the phones", () => {
  const sale = (id: string, index: number, amount = "25"): Msg => ({ t: "sale", id, index, amount, symbol: "USDT", createdAt: index });
  it("the first sale to use an address keeps it", () => {
    const all = foldSales([], [sale("a", 1), sale("b", 1, "99")]);
    expect(all.map(s => [s.id, s.amount])).toEqual([["a", "25"]]);
  });
  it("a sale's amount cannot be changed later", () =>
    expect(foldSales([], [sale("a", 1), sale("a", 1, "5"), sale("a", 2, "5")]).map(s => s.amount)).toEqual(["25"]));
  it("the first answer to a sale stands, and repeats change nothing", () => {
    const msgs: Msg[] = [sale("a", 1), { t: "close", id: "a", paid: false, seen: "3" }, { t: "close", id: "a", paid: true, seen: "25" }];
    const once = foldSales([], msgs);
    expect(once[0]!.closed).toEqual({ paid: false, seen: "3" });
    expect(foldSales(once, msgs)).toEqual(once);
  });
  it("an attendant cannot report sales on another attendant's addresses", () =>
    expect(foldSales([], [sale("a", 1), sale("b", 21)], i => i <= 20).map(s => s.index)).toEqual([1]));
  it("new addresses are added to the old ones", () =>
    expect(foldSlots([slotsMsg([watchSlot(master, 1)]), { t: "slots", packed: "junk" }, slotsMsg([watchSlot(master, 2)])]).map(s => s.index)).toEqual([1, 2]));
  it("strange messages are ignored", () => {
    for (const bad of [null, 5, "x", {}, { t: "sale" }, { ...sale("a", 1), amount: "-5" }, { ...sale("a", 1), amount: "0" }, { ...sale("a", 1), amount: 25 },
      { ...sale("a", 1), symbol: "toString" }, { ...sale("a", 1), index: 1.5 }, { t: "close", id: "a", paid: "yes", seen: "1" }, { t: "hello", shop: "", name: "x" }])
      expect(readMsg(bad)).toBeNull();
    expect(readMsg({ ...sale("a", 1), extra: "<script>" })).toEqual(sale("a", 1));
  });
});
