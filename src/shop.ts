// What the owner's and attendant's phones do with each other's messages.
import { mailboxKey, newMasterSecret, watchSlot } from "./core/keys";
import { newWordSecret } from "./core/words";
import { LIVE } from "./mode";
import type { Price, Pricing } from "./core/price";
import { foldPricing, foldSales, foldSlots, readMsg, slotsMsg, type Msg, type Sale } from "./core/sync";
import type { Symbol } from "./core/tokens";
import { paymentSource } from "./pay";
import { keyFor, type Hint } from "./pay/hints";
import { channelOf, newId, poll, post, seal, unseal } from "./pay/relay";
import { BATCH, indexesOf, load, save, type Attendant, type Owner, type Staff } from "./store";

type Letter = Msg | { hint: Hint };
const send = (key: string, msg: Letter) => post(channelOf(key), seal(key, msg));

// Messages never change, so each one is unlocked once. This keeps cheap phones quick.
const opened = new Map<string, (Msg | null)[]>();

async function receive(keys: string[]): Promise<Msg[][]> {
  const logs = await poll(keys.map(channelOf));
  return keys.map((key, i) => {
    const done = opened.get(key) ?? [];
    opened.set(key, done);
    for (const e of (logs[i] ?? []).slice(done.length)) done.push(readMsg(unseal(key, e.blob)));
    return done.filter(m => m !== null);
  });
}

/** Keeps a message until the relay has it, so a bad connection loses nothing. */
export function queue(key: string, msg: Letter) {
  save("ede2:outbox", [...load("ede2:outbox"), { id: newId(), key, msg }]);
}

let flushing = false;
export async function flush() {
  if (flushing) return;
  flushing = true;
  try {
    for (let next = load("ede2:outbox")[0]; next; next = load("ede2:outbox")[0]) {
      const { id, key, msg } = next;
      await send(key, msg);
      save("ede2:outbox", load("ede2:outbox").filter(w => w.id !== id));
    }
  } catch { /* Still queued. The next flush tries again. */ } finally { flushing = false; }
}

// ---- Owner's phone

function giveBatch(owner: Owner, a: Attendant) {
  queue(a.key, slotsMsg(Array.from({ length: BATCH }, (_, i) => watchSlot(owner.master, owner.nextIndex + i))));
  return { ...a, from: [...a.from, owner.nextIndex] };
}

export function addAttendant(name: string, owner = load("ede2:owner")!) {
  const blank: Attendant = { id: newId(), name, from: [], key: mailboxKey(owner.master, owner.attendants.length), sales: [] };
  queue(blank.key, { t: "hello", shop: owner.shop, name });
  if (owner.pricing) queue(blank.key, { t: "pricing", ...owner.pricing });
  const added = giveBatch(owner, blank);
  save("ede2:owner", { ...owner, nextIndex: owner.nextIndex + BATCH, attendants: [...owner.attendants, added] });
  void flush();
}

export const createShop = (shop: string, attendant: string) =>
  addAttendant(attendant, { shop, master: LIVE ? newWordSecret() : newMasterSecret(), nextIndex: 1, attendants: [] });

/**
 * Brings a shop back from its secret by reading its attendants' mailboxes again. The relay forgets old
 * messages, so if nothing is there we still watch the first addresses, where any money would be.
 */
export async function restoreShop(master: `0x${string}`) {
  const attendants: Attendant[] = [];
  let shop = "My shop", pricing: Pricing | undefined;
  for (let n = 0; ; n++) {
    const key = mailboxKey(master, n);
    const [msgs = []] = await receive([key]);
    const hello = msgs.find(m => m.t === "hello");
    if (!hello) break;
    shop = hello.shop;
    pricing = foldPricing(msgs);
    const from = foldSlots(msgs).map(s => s.index).filter(i => i % BATCH === 1);
    attendants.push({ id: newId(), name: hello.name, from, key, sales: [], ...(wasStopped(msgs) && { stopped: true }) });
  }
  if (attendants.length === 0)
    attendants.push({ id: newId(), name: "Earlier sales", from: [0, 1, 2, 3, 4].map(i => i * BATCH + 1), key: mailboxKey(master, 0), sales: [] });
  const nextIndex = Math.max(1 - BATCH, ...attendants.flatMap(a => a.from)) + BATCH;
  save("ede2:owner", { shop, master, nextIndex, attendants, saved: true, ...(pricing && { pricing }) });
}

const wasStopped = (msgs: Msg[]) => msgs.some(m => m.t === "stop");

/**
 * Ends an attendant's access. Their phone already holds keys to see the addresses it was given, so those
 * addresses are never used again. The owner keeps watching them, in case a customer pays late.
 */
export function stopAttendant(id: string, again = false) {
  const owner = load("ede2:owner")!;
  const a = owner.attendants.find(x => x.id === id);
  if (!a || a.stopped) return;
  queue(a.key, { t: "stop" });
  const after = { ...owner, attendants: owner.attendants.map(x => (x.id === id ? { ...x, stopped: true } : x)) };
  save("ede2:owner", after);
  if (again) addAttendant(a.name, after);
  void flush();
}

/** Sets the shop's currency on this phone and on every attendant's. */
export function setPricing(pricing?: Pricing) {
  const { pricing: _, ...owner } = load("ede2:owner")!;
  save("ede2:owner", { ...owner, ...(pricing && { pricing }) });
  for (const a of owner.attendants) if (!a.stopped) queue(a.key, { t: "pricing", ...pricing });
  void flush();
}

export function topUp(id: string) {
  const owner = load("ede2:owner")!;
  save("ede2:owner", {
    ...owner, nextIndex: owner.nextIndex + BATCH,
    attendants: owner.attendants.map(a => (a.id === id ? giveBatch(owner, a) : a)),
  });
  void flush();
}

export async function syncOwner() {
  const before = load("ede2:owner");
  if (!before) return;
  const all = await receive(before.attendants.map(a => a.key));
  const news = new Map(before.attendants.map((a, i) => [a.id, all[i] ?? []]));
  const owner = load("ede2:owner"); // It may have changed while we waited.
  if (!owner) return;
  save("ede2:owner", { ...owner, attendants: owner.attendants.map(a => {
    const mine = new Set(indexesOf(a));
    return { ...a, sales: foldSales(a.sales, news.get(a.id) ?? [], i => mine.has(i)) };
  }) });
}

// ---- Attendant's phone

/** Reads the owner's side of a link without joining. Returns null if there is nothing there. */
export async function readInvite(key: string): Promise<{ shop: string; name: string } | "stopped" | null> {
  const [msgs = []] = await receive([key]);
  const hello = msgs.find(m => m.t === "hello");
  if (wasStopped(msgs)) return "stopped";
  return hello && msgs.some(m => m.t === "slots") ? { shop: hello.shop, name: hello.name } : null;
}

export async function joinShop(key: string, about: { shop: string; name: string }) {
  if (load("ede2:staff")?.key !== key) save("ede2:staff", { key, ...about, slots: [], sales: [] });
  await syncStaff().catch(() => undefined);
}

export async function syncStaff() {
  const key = load("ede2:staff")?.key;
  if (!key) return;
  const [msgs = []] = await receive([key]);
  const staff = load("ede2:staff");
  if (staff?.key !== key) return;
  const sales = foldSales(staff.sales, msgs);
  const used = doneWith({ ...staff, sales });
  const known = new Map([...foldSlots(msgs), ...staff.slots].map(s => [s.index, s]));
  const { pricing: _, parked, ...rest } = staff, pricing = foldPricing(msgs);
  if (staff.stopped || wasStopped(msgs)) {
    // The sale on the screen may be finished, because its customer may be paying right now. Everything else goes.
    const now = sales.find(s => s.id === staff.current);
    return save("ede2:staff", { ...rest, stopped: true, sales: now ? [now] : [], slots: now ? staff.slots.filter(s => s.index === now.index) : [] });
  }
  save("ede2:staff", { ...rest, ...(parked && { parked }), ...(pricing && { pricing }), sales, slots: [...known.values()].filter(s => !used.has(s.index)).sort((a, b) => a.index - b.index) });
}

/** Addresses whose sales are over on this phone, so it no longer needs to look at them. */
const doneWith = (staff: Staff) =>
  new Set(staff.sales.filter(s => s.id !== staff.current && !staff.parked?.includes(s.id)).map(s => s.index));

export const freeSlots = (staff: Staff) => {
  const used = new Set(staff.sales.map(s => s.index));
  return staff.slots.filter(s => !used.has(s.index));
};

/**
 * Starts a sale on an address nobody else has. Two phones can share one attendant link, so the
 * relay's order decides who got the address first; otherwise one payment could turn both green.
 * Returns null when no clean addresses are left. Throws if the relay cannot be reached.
 */
export async function claimSale(amount: bigint, symbol: Symbol, price?: Price): Promise<Sale | null> {
  for (let tries = 0; tries < 10; tries++) {
    await syncStaff();
    const staff = load("ede2:staff")!;
    if (staff.stopped) return null;
    // Money already at an address would turn a new sale green before its customer paid.
    const free = freeSlots(staff);
    const paid = await paymentSource.payments(free);
    const slot = free.find((_, i) => paid[i]?.length === 0);
    if (!slot) return null;
    const id = newId();
    await send(staff.key, { t: "sale", id, index: slot.index, amount: amount.toString(), symbol, createdAt: Date.now(), ...(price && { price }) });
    const [msgs = []] = await receive([staff.key]);
    const now = load("ede2:staff")!;
    const sales = foldSales(now.sales, msgs);
    const won = sales.find(s => s.index === slot.index);
    if (won?.id !== id) { save("ede2:staff", { ...now, sales }); continue; }
    // A routine check may have dropped this address already, thinking another phone was using it.
    save("ede2:staff", { ...now, sales, current: id, slots: [slot, ...now.slots.filter(s => s.index !== slot.index)] });
    return won;
  }
  throw new Error("Could not get an address");
}

export function closeSale(sale: Sale, paid: boolean, seen: bigint) {
  const staff = load("ede2:staff");
  if (!staff || sale.closed) return;
  const msg: Msg = { t: "close", id: sale.id, paid, seen: seen.toString() };
  save("ede2:staff", { ...staff, sales: foldSales(staff.sales, [msg]) });
  queue(staff.key, msg);
  // Tells anyone who still has the payment link not to use it.
  const slot = staff.slots.find(s => s.index === sale.index);
  if (slot) queue(keyFor(slot.address), { hint: paid ? "paid" : "cancelled" });
  void flush();
}

/** Leaves the sale on the screen waiting, so the attendant can serve someone else. */
export function parkSale() {
  const staff = load("ede2:staff");
  if (!staff?.current || staff.stopped) return;
  const { current, ...rest } = staff;
  save("ede2:staff", { ...rest, parked: [...(staff.parked ?? []).filter(id => id !== current), current] });
}

export function openSale(id: string) {
  const staff = load("ede2:staff");
  if (staff && !staff.current) save("ede2:staff", { ...staff, current: id, parked: (staff.parked ?? []).filter(x => x !== id) });
}

export function leaveSale() {
  const staff = load("ede2:staff");
  if (!staff) return;
  const { current: _, ...rest } = staff, used = doneWith(rest);
  save("ede2:staff", staff.stopped ? { ...rest, sales: [], slots: [] } : { ...rest, slots: staff.slots.filter(s => !used.has(s.index)) });
}
