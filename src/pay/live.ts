// REAL MONEY. Reads AnomaPay payments on BNB Chain.
// Our server hands over every shop's sealed notes, and this phone tries its own keys on them.
// So neither our server nor AnomaPay's indexer is told which payments this phone is watching.
import { deserializeResourcesPayload } from "@anomaorg/anoma-app-sdk";
import { NullifierKey } from "@anomaorg/arm-bindings";
import { fromHex } from "@anomaorg/anoma-app-sdk/primitives";
import type { Payment } from "../core/check";
import type { WatchSlot } from "../core/keys";
import { isSpendableByOwner, type Trusted } from "../core/note";
import { BNB_CHAIN } from "../core/tokens";
import { load, save, type Seen } from "../store";
import type { PaymentSource } from "./source";

type Hex = `0x${string}`;

/** From AnomaPay's published contracts, and the same as its live settings on 31 December 2026. */
export const LIVE_TRUSTED: Trusted = {
  logicRef: "0xbcab4a348e091a47923a602d09d79077ff8a31f227355c9acdf628b6900db9f3",
  forwarder: "0x4902fDf89CaA9F5957892367FE6ef2fa65Daa607",
};
/** Older than this and we say "can't check" instead of "waiting". */
const TOO_OLD_MS = 45_000;

/** `blob` is a sealed note. Without one, the row says that the note behind `tag` was spent. */
export type Row = { block: number; tag: string; blob: string | null; tx: string; at: number };
type Page = { rows: Row[]; upTo: number; more: boolean; age: number | null };

const hex = (h: string): Hex => (h.startsWith("0x") ? h.toLowerCase() : `0x${h.toLowerCase()}`) as Hex;

/** Returns null unless the note opens with this key AND is real money that the owner can spend. */
export async function openNote(row: Row, watch: WatchSlot, trusted = LIVE_TRUSTED): Promise<Seen["payments"][number] | null> {
  if (!row.blob) return null;
  const [r] = await deserializeResourcesPayload(fromHex(watch.encryption), [
    { payload: hex(row.blob), transactionHash: hex(row.tx), transactionTimestamp: row.at, chainId: BNB_CHAIN }]);
  if (!r || !isSpendableByOwner({ ...r.encoded, forwarder: r.forwarder, token: r.erc20TokenAddress }, watch.address, trusted)) return null;
  // The note's contents must be exactly what the blockchain recorded.
  if (hex(r.resource.commitment().toHex()) !== hex(row.tag)) return null;
  return {
    id: hex(row.tag), token: r.erc20TokenAddress, amount: String(r.encoded.quantity), at: row.at,
    ...(watch.nullifier && { spentTag: hex(r.resource.nullifier(new NullifierKey(fromHex(watch.nullifier))).toHex()) }),
  };
}

/** Adds one row to what is known about one address. A note counts once, however often it is repeated. */
export async function readRow(known: Seen["payments"], row: Row, watch: WatchSlot, trusted = LIVE_TRUSTED): Promise<Seen["payments"]> {
  if (!row.blob) return known.some(p => p.spentTag === hex(row.tag) && !p.collected)
    ? known.map(p => (p.spentTag === hex(row.tag) ? { ...p, collected: true } : p)) : known;
  const found = await openNote(row, watch, trusted);
  return found && !known.some(p => p.id === found.id) ? [...known, found] : known;
}

async function page(after: number): Promise<Page> {
  const res = await fetch(`/api/notes?after=${after}`, { signal: AbortSignal.timeout(12_000) });
  if (!res.ok) throw new Error(`Server said ${res.status}`);
  return res.json() as Promise<Page>;
}

// The owner's copy also learns when money has been collected, so it is kept apart from an attendant's.
const nameOf = (w: WatchSlot) => (w.nullifier ? `owner:${w.address}` : w.address);
const toPayment = (p: Seen["payments"][number]): Payment => ({ ...p, amount: BigInt(p.amount), chainId: BNB_CHAIN, settled: true });

export const liveSource: PaymentSource = {
  async payments(watches) {
    if (watches.length === 0) return [];
    const seen = new Map(watches.map(w => [nameOf(w), load("ede2:seen")[nameOf(w)] ?? { upTo: 0, payments: [] }]));
    let tried = 0;
    for (let more = true; more;) {
      const got = await page(Math.min(...[...seen.values()].map(s => s.upTo)));
      for (const w of watches) {
        let { upTo, payments } = seen.get(nameOf(w))!;
        for (const row of got.rows) if (row.block > upTo) {
          payments = await readRow(payments, row, w);
          // Let the screen breathe on slow phones.
          if (++tried % 40 === 0) await new Promise(r => setTimeout(r));
        }
        seen.set(nameOf(w), { upTo: Math.max(upTo, got.upTo), payments });
      }
      save("ede2:seen", { ...load("ede2:seen"), ...Object.fromEntries(seen) });
      more = got.more;
      if (!more && (got.age === null || got.age > TOO_OLD_MS)) throw new Error("The list of payments is out of date");
    }
    return watches.map(w => seen.get(nameOf(w))!.payments.map(toPayment));
  },
};
