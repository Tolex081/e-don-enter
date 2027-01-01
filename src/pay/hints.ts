// Small notes from the customer's page, so the attendant knows the code was scanned.
// Anyone who has seen the QR code could send one, so they never count as payment. Only the money itself does.
import { sha256 } from "@noble/hashes/sha2";
import { utf8ToBytes } from "@noble/hashes/utils";
import { channelOf, poll, post, seal, toUrl, unseal } from "./relay";

export type Hint = "opened" | "paying";
const keyFor = (address: string) => toUrl(sha256(utf8ToBytes(`e-don-enter:hint:${address}`)));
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
  return new Set(hints.filter((h): h is Hint => h === "opened" || h === "paying"));
}
