// Links that open AnomaPay's own app. The formats were read from its public web app on 31 December 2026
// and are not documented, so test/live.test.ts and spike/paylink.mjs check them.
import bs58 from "bs58";
import { formatUnits } from "viem";
import { saleSeed } from "../core/keys";
import type { PayRequest } from "../core/request";
import { TOKENS } from "../core/tokens";

const APP = "https://anomapay.app/personal";

/** AnomaPay's payment request page, filled in with the sale's address, token and exact amount. */
export function payLink({ address, symbol, due }: Pick<PayRequest, "address" | "symbol" | "due">): string {
  const ask = new TextEncoder().encode(`bsc:${symbol.toLowerCase()}|${formatUnits(due, TOKENS[symbol].decimals)}`);
  return `${APP}/pay/${bs58.encode(Uint8Array.from([...bs58.decode(address), ...ask]))}`;
}

/**
 * Owner only. AnomaPay's claim page moves a sale's money to whoever is logged in.
 * Anyone holding this link can take that sale's money, so it is made only when the owner presses the button.
 */
export const claimLink = (master: `0x${string}`, index: number) => `${APP}/claim/${bs58.encode(saleSeed(master, index))}`;
