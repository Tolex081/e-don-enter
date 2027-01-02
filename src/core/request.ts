import { isValidPayAddress } from "@anomaorg/anoma-app-sdk";
import { isCurrency, type Price } from "./price";
import { TOKENS, type Symbol } from "./tokens";

/** What the customer's phone learns from the QR code, the link or the picture code. */
export type PayRequest = { address: string; symbol: Symbol; due: bigint; expires: number; shop: string; price?: Price };

export const QR_LIFE_MS = 15 * 60_000;
/** A link sent to someone who isn't in the shop. */
export const LINK_LIFE_MS = 24 * 3600_000;

export const encodeRequest = (r: PayRequest) =>
  `#/pay/${r.address}/${r.symbol}/${r.due}/${r.expires}/${encodeURIComponent(r.shop)}` + (r.price ? `/${r.price.code}/${r.price.amount}` : "");

/** Returns null unless every part is present and sensible. */
export function decodeRequest(hash: string): PayRequest | null {
  const [, route, address = "", symbol = "", due = "", expires = "", shop = "", code, local = ""] = hash.split("/");
  if (route !== "pay" || !Object.hasOwn(TOKENS, symbol) || !/^[1-9]\d{0,29}$/.test(due) || !/^\d{13}$/.test(expires)) return null;
  if (code !== undefined && (!isCurrency(code) || !/^[1-9]\d{0,15}$/.test(local))) return null;
  try {
    const name = decodeURIComponent(shop).trim().slice(0, 40);
    if (!name || !isValidPayAddress(address)) return null;
    return { address, symbol: symbol as Symbol, due: BigInt(due), expires: Number(expires), shop: name, ...(code && { price: { code, amount: local } }) };
  } catch {
    return null;
  }
}
