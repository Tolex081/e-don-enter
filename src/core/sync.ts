import { packSlots, unpackSlots, type WatchSlot } from "./keys";
import { isCurrency, parseRate, type Price, type Pricing } from "./price";
import { TOKENS, type Symbol } from "./tokens";

/** What an owner's phone and an attendant's phone tell each other, always sealed. */
export type Msg =
  | { t: "hello"; shop: string; name: string }
  | { t: "slots"; packed: string }
  /** The shop's own currency. No code means the shop prices in USDT. The newest message counts. */
  | { t: "pricing"; code?: string; rate?: string }
  /** The owner has stopped this attendant. Nothing after this can start a sale. */
  | { t: "stop" }
  | { t: "sale"; id: string; index: number; amount: string; symbol: Symbol; createdAt: number; price?: Price }
  /** `seen` is how much had entered when the attendant closed the sale. */
  | { t: "close"; id: string; paid: boolean; seen: string };

export type Sale = {
  id: string; index: number; amount: string; symbol: Symbol; createdAt: number; price?: Price;
  closed?: { paid: boolean; seen: string };
};

const text = (v: unknown, max: number): v is string => typeof v === "string" && v.length > 0 && v.length <= max;
const units = (v: unknown): v is string => typeof v === "string" && /^(0|[1-9]\d{0,29})$/.test(v);

/** Another phone wrote this, so nothing is trusted until it has been checked. */
export function readMsg(raw: unknown): Msg | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  if (m.t === "hello" && text(m.shop, 40) && text(m.name, 40)) return { t: "hello", shop: m.shop, name: m.name };
  if (m.t === "slots" && text(m.packed, 12_000)) return { t: "slots", packed: m.packed };
  if (m.t === "stop") return { t: "stop" };
  if (m.t === "pricing" && m.code === undefined) return { t: "pricing" };
  if (m.t === "pricing" && isCurrency(m.code) && (m.rate === undefined || (text(m.rate, 20) && parseRate(m.rate))))
    return { t: "pricing", code: m.code, ...(typeof m.rate === "string" && { rate: m.rate }) };
  if (m.t === "sale" && text(m.id, 64) && Number.isSafeInteger(m.index) && units(m.amount) && m.amount !== "0"
    && typeof m.symbol === "string" && Object.hasOwn(TOKENS, m.symbol) && Number.isSafeInteger(m.createdAt))
    return { t: "sale", id: m.id, index: m.index as number, amount: m.amount, symbol: m.symbol as Symbol, createdAt: m.createdAt as number, ...readPrice(m.price) };
  if (m.t === "close" && text(m.id, 64) && typeof m.paid === "boolean" && units(m.seen))
    return { t: "close", id: m.id, paid: m.paid, seen: m.seen };
  return null;
}

/** The price in the shop's money is only a note beside the sale. A bad one is dropped, and the sale stays. */
function readPrice(raw: unknown): { price?: Price } {
  const p = raw as Price | undefined;
  return p && typeof p === "object" && isCurrency(p.code) && units(p.amount) && p.amount !== "0" ? { price: { code: p.code, amount: p.amount } } : {};
}

export function foldPricing(msgs: Msg[]): Pricing | undefined {
  const last = msgs.findLast(m => m.t === "pricing");
  return last?.code ? { code: last.code, ...(last.rate && { rate: last.rate }) } : undefined;
}

/**
 * Adds messages to the sales already known. The first sale to use an address keeps it, so two
 * phones can never both own one address, and a sale's amount can never be changed afterwards.
 */
export function foldSales(known: Sale[], msgs: Msg[], allowed: (index: number) => boolean = () => true): Sale[] {
  const byIndex = new Map(known.map(s => [s.index, s]));
  const byId = new Map(known.map(s => [s.id, s.index]));
  let stopped = false;
  for (const m of msgs) {
    if (m.t === "stop") stopped = true;
    if (m.t === "sale" && !stopped && allowed(m.index) && !byIndex.has(m.index) && !byId.has(m.id)) {
      const { t: _, ...sale } = m;
      byIndex.set(m.index, sale);
      byId.set(m.id, m.index);
    }
    if (m.t === "close") {
      const sale = byIndex.get(byId.get(m.id) ?? -1);
      if (sale && !sale.closed) byIndex.set(sale.index, { ...sale, closed: { paid: m.paid, seen: m.seen } });
    }
  }
  return [...byIndex.values()].sort((a, b) => a.createdAt - b.createdAt || a.index - b.index);
}

export const slotsMsg = (slots: WatchSlot[]): Msg => ({ t: "slots", packed: packSlots(slots) });

const unpacked = new Map<string, WatchSlot[]>();
function unpackOnce(packed: string) {
  let slots = unpacked.get(packed);
  if (!slots) unpacked.set(packed, slots = unpackSlots(packed) ?? []);
  return slots;
}

export function foldSlots(msgs: Msg[]): WatchSlot[] {
  const all = new Map<number, WatchSlot>();
  for (const m of msgs) if (m.t === "slots") for (const s of unpackOnce(m.packed)) if (!all.has(s.index)) all.set(s.index, s);
  return [...all.values()];
}
