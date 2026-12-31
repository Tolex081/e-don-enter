import {
  createUserKeyringFromIkm, decodePayAddress, encodePayAddress, extractUserPublicKeys, KeyPair,
} from "@anomaorg/anoma-app-sdk";
import { fromHex, generateRandomBytes, toHex } from "@anomaorg/anoma-app-sdk/primitives";
import { hkdf } from "@noble/hashes/hkdf";
import { sha256 } from "@noble/hashes/sha2";
import { fromUrl, toUrl } from "../pay/relay";

type Hex = `0x${string}`;

/** Everything an attendant's phone holds for one sale. It can look, but it cannot spend. */
export type WatchSlot = {
  index: number; address: string; discovery: Hex; encryption: Hex;
  /** Owner's phone only: shows when this sale's money has been collected. Never sent to anyone. */
  nullifier?: Hex;
};

export const newMasterSecret = (): Hex => toHex(generateRandomBytes(32));

/** Owner only. Each sale number gives a separate keyring that the owner can always recreate. */
export const saleKeyring = (master: Hex, index: number) =>
  createUserKeyringFromIkm(fromHex(master), `e-don-enter:sale:${index}`);

/** The secret behind one sale's keyring. AnomaPay's claim links are made from the same kind of secret. */
export const saleSeed = (master: Hex, index: number) =>
  hkdf(sha256, fromHex(master), `e-don-enter:sale:${index}`, "", 32);

/** Opens the mailbox shared with the owner's nth attendant, so the owner's 12 words can find it again. */
export const mailboxKey = (master: Hex, n: number) =>
  toUrl(hkdf(sha256, fromHex(master), `e-don-enter:mailbox:${n}`, "", 32));

export function ownerSlot(master: Hex, index: number): WatchSlot {
  return { ...watchSlot(master, index), nullifier: toHex(saleKeyring(master, index).nullifierKeyPair.nk) };
}

export function watchSlot(master: Hex, index: number): WatchSlot {
  const k = saleKeyring(master, index);
  return {
    index,
    address: encodePayAddress(extractUserPublicKeys(k)),
    discovery: toHex(k.discoveryKeyPair.privateKey),
    encryption: toHex(k.encryptionKeyPair.privateKey),
  };
}

// Each slot is packed as: index(4) authority public(33) nullifier commitment(32) discovery(32) encryption(32).
// The other two public keys are worked out again from their private halves.
const SLOT = 133;

export function packSlots(slots: WatchSlot[]): string {
  const packed = new Uint8Array(SLOT * slots.length);
  slots.forEach((s, i) => {
    const pub = decodePayAddress(s.address);
    const at = i * SLOT;
    new DataView(packed.buffer).setUint32(at, s.index);
    packed.set(pub.authorityPublicKey, at + 4);
    packed.set(pub.nullifierKeyCommitment, at + 37);
    packed.set(fromHex(s.discovery), at + 69);
    packed.set(fromHex(s.encryption), at + 101);
  });
  return toUrl(packed);
}

/** Returns null for anything damaged. */
export function unpackSlots(text: string): WatchSlot[] | null {
  try {
    const packed = fromUrl(text);
    if (packed.length === 0 || packed.length % SLOT !== 0) return null;
    const slots: WatchSlot[] = [];
    for (let at = 0; at < packed.length; at += SLOT) {
      const discovery = packed.slice(at + 69, at + 101);
      const encryption = packed.slice(at + 101, at + 133);
      slots.push({
        index: new DataView(packed.buffer).getUint32(at),
        address: encodePayAddress({
          authorityPublicKey: packed.slice(at + 4, at + 37),
          nullifierKeyCommitment: packed.slice(at + 37, at + 69),
          discoveryPublicKey: KeyPair.derivePublicKey(discovery),
          encryptionPublicKey: KeyPair.derivePublicKey(encryption),
        }),
        discovery: toHex(discovery),
        encryption: toHex(encryption),
      });
    }
    return slots;
  } catch {
    return null;
  }
}
