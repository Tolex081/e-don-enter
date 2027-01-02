// Small notes about one sale between the customer's page and the attendant's phone: the page was opened, the sale was cancelled.
// Anyone who has the payment link could send one, so they never count as payment. Only the money itself does.
import { sha256 } from "@noble/hashes/sha2";
import { utf8ToBytes } from "@noble/hashes/utils";
import { channelOf, poll, post, seal, toUrl, unseal } from "./relay";

const ALL = ["opened", "paying", "paid", "cancelled"] as const;
/** The customer's page says the first two. The attendant's phone says the last two, so an old link isn't paid by mistake. */
export type Hint = typeof ALL[number];
export const keyFor = (address: string) => toUrl(sha256(utf8ToBytes(`e-don-enter:hint:${address}`)));
const sent = new Set<string>();

export function tell(address: string, hint: Hint) {
  const key = keyFor(address), once = `${address}:${hint}`;
  if (sent.has(once)) return;
  sent.add(once);
  post(channelOf(key), seal(key, { hint })).catch(() => sent.delete(once));
}

export async function heard(address: string): Promise<Set<Hint>> {
  const key = keyFor(address), [entries = []] = await poll([channelOf(key)]);
  const hints = entries.map(e => (unseal(key, e.blob) as { hint?: unknown } | null | undefined)?.hint);
  return new Set(hints.filter((h): h is Hint => ALL.includes(h as Hint)));
}
