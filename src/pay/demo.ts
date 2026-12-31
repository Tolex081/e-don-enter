// DEMO MODE. The money is pretend and the "blockchain" is our relay.
// The keys and encryption are real: payments are encrypted to the sale's public address
// and read back with the watch keys, through the same SDK call the live version will use.
import { AuthorityVerifyingKey, Ciphertext, PublicKey, SecretKey } from "@anomaorg/arm-bindings";
import { calculateLabelRef, calculateValueRefFromAuth, decodePayAddress, deserializeResourcesPayload, type UserPublicKeys } from "@anomaorg/anoma-app-sdk";
import { fromHex, toHex } from "@anomaorg/anoma-app-sdk/primitives";
import type { Payment } from "../core/check";
import type { WatchSlot } from "../core/keys";
import { BNB_CHAIN, TOKENS } from "../core/tokens";
import { isSpendableByOwner, type Trusted } from "../core/note";
import { fromUrl, poll, post, publicChannel, toUrl, type Entry } from "./relay";
import type { PaymentSender, PaymentSource, PayResult } from "./source";

export const OFFLINE_KEY = "ede2:demo-offline";
/** Made-up values. The real ones must come from AnomaPay. */
export const DEMO_TRUSTED: Trusted = { logicRef: `0x${"01".repeat(32)}`, forwarder: `0x${"11".repeat(20)}` };
/** Real private payments take longer than this. */
export const DEMO_DELAY_MS = 3000;

const channels = new Map<string, string>();
const channelFor = (address: string) => {
  let c = channels.get(address);
  if (!c) channels.set(address, c = publicChannel(`demo-pay:${toHex(decodePayAddress(address).discoveryPublicKey)}`));
  return c;
};
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const hexBytes = (hex: string) => fromHex(hex as `0x${string}`);

type Cheat = { logicRef?: string; spender?: UserPublicKeys };

/** The inside of a note, laid out as AnomaPay does it. The tests also use it to make notes for the live reader. */
export function plaintext(amount: bigint, token: string, to: UserPublicKeys, cheat: Cheat, trusted = DEMO_TRUSTED) {
  const spender = cheat.spender ?? to;
  const label = calculateLabelRef(trusted.forwarder, token as `0x${string}`);
  const value = calculateValueRefFromAuth(new AuthorityVerifyingKey(spender.authorityPublicKey), toHex(to.encryptionPublicKey));
  const out: number[] = [];
  const little = (n: bigint, size: number) => {
    for (let i = 0; i < size; i++) out.push(Number((n >> BigInt(8 * i)) & 255n));
  };
  const list = (b: Uint8Array) => { little(BigInt(b.length), 8); out.push(...b); };
  // Same field order as the SDK's own notes: logic, label, amount, value, ephemeral, nonce, nullifier key, seed.
  out.push(...hexBytes(cheat.logicRef ?? trusted.logicRef), ...label.toBytes());
  little(amount, 16);
  out.push(...value.toBytes(), 0, ...crypto.getRandomValues(new Uint8Array(32)));
  out.push(...to.nullifierKeyCommitment, ...crypto.getRandomValues(new Uint8Array(32)));
  list(hexBytes(trusted.forwarder)); list(hexBytes(token));
  return Uint8Array.from(out);
}

/** Pretend to be a customer. Only the public address is needed, as in real life. */
export async function demoPay(address: string, token: string, amount: bigint, delay = DEMO_DELAY_MS, cheat: Cheat = {}) {
  const to = decodePayAddress(address);
  const secret = Ciphertext.encrypt(
    plaintext(amount, token, to, cheat),
    new PublicKey(to.encryptionPublicKey),
    SecretKey.random(),
  );
  await wait(delay);
  await post(channelFor(address), toUrl(new Uint8Array(secret.inner())));
}

const read = new Map<string, Payment | null>();

/** Opens one note. The answer never changes, so it is worked out once. */
async function open(entry: Entry, watch: WatchSlot): Promise<Payment | null> {
  const id = `${watch.index}:${entry.seq}`;
  const known = read.get(id);
  if (known !== undefined) return known;
  const [r] = await deserializeResourcesPayload(fromHex(watch.encryption), [
    { payload: toHex(fromUrl(entry.blob)), transactionHash: id, transactionTimestamp: entry.at, chainId: BNB_CHAIN },
  ]);
  const genuine = r && isSpendableByOwner({ ...r.encoded, forwarder: r.forwarder, token: r.erc20TokenAddress }, watch.address, DEMO_TRUSTED);
  const payment = genuine
    ? { id, chainId: r.chainId, token: r.erc20TokenAddress, amount: BigInt(r.encoded.quantity), at: entry.at, settled: true } : null;
  read.set(id, payment);
  return payment;
}

export const demoSource: PaymentSource = {
  async payments(watches) {
    if (localStorage.getItem(OFFLINE_KEY)) throw new Error("Demo connection is off");
    const logs = await poll(watches.map(w => channelFor(w.address)));
    return Promise.all(watches.map(async (w, i) =>
      (await Promise.all((logs[i] ?? []).map(e => open(e, w)))).filter(p => p !== null)));
  },
};

/** Which way the pretend payment goes, chosen on the customer page. */
export type DemoOutcome = PayResult;
export const OUTCOME_KEY = "ede2:demo-outcome";

export const demoSender: PaymentSender = {
  async pay(request, onStage) {
    const outcome = (localStorage.getItem(OUTCOME_KEY) ?? "sent") as DemoOutcome;
    onStage("approve");
    await wait(1200);
    if (outcome === "declined" || outcome === "no-money") return outcome;
    onStage("protect");
    await wait(1500);
    onStage("send");
    // Even when the customer's connection drops here, the money still arrives.
    await demoPay(request.address, TOKENS[request.symbol].address, request.due, 1200);
    return outcome;
  },
};

/** A pretend fee. AnomaPay's real fee is not known yet. */
export const demoGatherFee = (count: number) => 10n ** 17n + BigInt(count) * 5n * 10n ** 16n;
