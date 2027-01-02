import { useCallback, useSyncExternalStore } from "react";
import type { WatchSlot } from "./core/keys";
import type { Msg, Sale } from "./core/sync";
import type { Pricing } from "./core/price";
import type { Hint } from "./pay/hints";
import { BNB_CHAIN, TOKENS, type Symbol } from "./core/tokens";
import { LIVE } from "./mode";
import type { Voice } from "./voice";

/** `key` opens the private mailbox this attendant shares with the owner. */
export type Attendant = { id: string; name: string; from: number[]; key: string; sales: Sale[]; stopped?: boolean };
/** `saved` means the owner has written down the words that bring this shop back. Real money only. */
export type Owner = { shop: string; master: `0x${string}`; nextIndex: number; attendants: Attendant[]; saved?: boolean; pricing?: Pricing };
export type Staff = { key: string; shop: string; name: string; slots: WatchSlot[]; sales: Sale[]; current?: string; pricing?: Pricing; stopped?: boolean;
  /** Sales this phone left waiting while it serves someone else, oldest first. */
  parked?: string[] };
export type Gathered = { ids: string[]; balance: Record<Symbol, string> };
/** Payments this customer's phone has sent or may have sent, so it can warn before paying twice. */
export type Sent = { address: string; due: string };
/** Real payments already found at one address, and how far along the blockchain we have looked. */
export type Seen = {
  upTo: number;
  payments: { id: string; token: string; amount: string; at: number; spentTag?: string; collected?: boolean }[];
};
export type Waiting = { id: string; key: string; msg: Msg | { hint: Hint } };

// Each phone keeps only its own data here.
type Shape = {
  "ede2:owner": Owner | null; "ede2:staff": Staff | null;
  "ede2:gathered": Gathered; "ede2:sent": Sent[]; "ede2:outbox": Waiting[];
  "ede2:seen": Record<string, Seen>; "ede2:voice": Voice;
};
type Key = keyof Shape;
const empty: Shape = {
  "ede2:owner": null, "ede2:staff": null,
  "ede2:gathered": { ids: [], balance: { USDT: "0", USDC: "0" } }, "ede2:sent": [], "ede2:outbox": [], "ede2:seen": {}, "ede2:voice": "pcm",
};
// Real and pretend shops must never mix, so each has its own place in the browser.
const PREFIX = LIVE ? "ede-live:" : "ede2:";
const place = (key: Key) => key.replace("ede2:", PREFIX);
const cache = new Map<string, { raw: string | null; value: unknown }>();

export function load<K extends Key>(key: K): Shape[K] {
  const raw = localStorage.getItem(place(key));
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as Shape[K];
  const value = raw ? (JSON.parse(raw) as Shape[K]) : empty[key];
  cache.set(key, { raw, value });
  return value;
}

export function save<K extends Key>(key: K, value: Shape[K]) {
  const raw = JSON.stringify(value);
  if (raw === localStorage.getItem(place(key))) return;
  localStorage.setItem(place(key), raw);
  window.dispatchEvent(new Event("ede:change"));
}

export function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener("ede:change", notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener("ede:change", notify);
  };
}

export const useStored = <K extends Key>(key: K) =>
  useSyncExternalStore(subscribe, useCallback(() => load(key), [key]));

export const expectedOf = (s: Sale) => ({
  amount: BigInt(s.amount), token: TOKENS[s.symbol].address, chainId: BNB_CHAIN,
});

export const BATCH = 20;
export const LOW = 5;

export const indexesOf = (a: Attendant) => a.from.flatMap(start => Array.from({ length: BATCH }, (_, i) => start + i));

/** Addresses this attendant can still use: no sale has used them and no money has reached them. */
export function unusedCount(a: Attendant, hasMoney: (index: number) => boolean) {
  const used = new Set(a.sales.map(s => s.index));
  return indexesOf(a).filter(i => !used.has(i) && !hasMoney(i)).length;
}

const wipe = (prefix: string) =>
  Object.keys(localStorage).filter(k => k.startsWith(prefix)).forEach(k => localStorage.removeItem(k));

/** Removes everything for this mode only. */
export function clearPhone() {
  wipe(PREFIX);
  window.dispatchEvent(new Event("ede:change"));
}

/** The first version of the demo kept everything in one browser. That data no longer fits. */
export const clearOldDemo = () => wipe("ede:");
