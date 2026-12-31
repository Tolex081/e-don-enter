import { entropyToMnemonic, mnemonicToEntropy } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { fromHex, generateRandomBytes, toHex } from "@anomaorg/anoma-app-sdk/primitives";

/** A shop secret that can be written down as 12 ordinary words. */
export const newWordSecret = () => toHex(generateRandomBytes(16));
export const wordsOf = (master: `0x${string}`) => entropyToMnemonic(fromHex(master), wordlist).split(" ");

/** Returns null if a word is wrong, missing or out of order. */
export function secretFrom(text: string): `0x${string}` | null {
  const words = text.toLowerCase().trim().split(/[^a-z]+/).filter(Boolean);
  if (words.length !== 12) return null;
  try { return toHex(mnemonicToEntropy(words.join(" "), wordlist)); } catch { return null; }
}
