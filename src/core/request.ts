import { isValidPayAddress } from "@anomaorg/anoma-app-sdk";
import { TOKENS, type Symbol } from "./tokens";

/** What the customer's phone learns from the QR code. */
export type PayRequest = { address: string; symbol: Symbol; due: bigint; expires: number; shop: string };

export const QR_LIFE_MS = 15 * 60_000;

export const encodeRequest = (r: PayRequest) =>
  `#/pay/${r.address}/${r.symbol}/${r.due}/${r.expires}/${encodeURIComponent(r.shop)}`;

/** Returns null unless every part is present and sensible. */
export function decodeRequest(hash: string): PayRequest | null {
  const [, route, address = "", symbol = "", due = "", expires = "", shop = ""] = hash.split("/");
  if (route !== "pay" || !Object.hasOwn(TOKENS, symbol) || !/^[1-9]\d{0,29}$/.test(due) || !/^\d{13}$/.test(expires)) return null;
  try {
    const name = decodeURIComponent(shop).trim().slice(0, 40);
    if (!name || !isValidPayAddress(address)) return null;
    return { address, symbol: symbol as Symbol, due: BigInt(due), expires: Number(expires), shop: name };
  } catch {
    return null;
  }
}
