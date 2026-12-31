// Talks to our relay (server/core.mjs), which stores sealed messages it cannot read.
import { xchacha20poly1305 } from "@noble/ciphers/chacha";
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex, concatBytes, utf8ToBytes } from "@noble/hashes/utils";

export type Entry = { seq: number; at: number; blob: string };

export const toUrl = (b: Uint8Array) => {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
};
export const fromUrl = (s: string) =>
  Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));

// crypto.randomUUID and crypto.subtle do not exist on http:// addresses, such as a phone on shop Wi-Fi.
export const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));
export const newId = () => bytesToHex(randomBytes(16));
export const newKey = () => toUrl(randomBytes(32));
export const isKey = (k: string) => /^[\w-]{43}$/.test(k);

const derive = (label: string, key: string) => sha256(concatBytes(utf8ToBytes(`e-don-enter:${label}:`), fromUrl(key)));
export const channelOf = (key: string) => bytesToHex(derive("channel", key));
export const publicChannel = (label: string) => bytesToHex(sha256(utf8ToBytes(`e-don-enter:${label}`)));

export function seal(key: string, message: unknown): string {
  const text = JSON.stringify(message);
  // Pad with spaces so the length does not hint at the amount.
  const plain = utf8ToBytes(text.padEnd(Math.ceil((text.length + 1) / 256) * 256));
  const nonce = randomBytes(24);
  return toUrl(concatBytes(nonce, xchacha20poly1305(derive("seal", key), nonce, utf8ToBytes(channelOf(key))).encrypt(plain)));
}

/** Returns undefined for anything not sealed with this key. */
export function unseal(key: string, blob: string): unknown {
  try {
    const all = fromUrl(blob);
    const plain = xchacha20poly1305(derive("seal", key), all.slice(0, 24), utf8ToBytes(channelOf(key))).decrypt(all.slice(24));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    return undefined;
  }
}

async function ask<T>(path: string, data: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data), signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Relay said ${res.status}`);
  return res.json() as Promise<T>;
}

export const post = (channel: string, blob: string) => ask<{ seq: number }>("/api/send", { channel, blob });

const logs = new Map<string, Entry[]>();

/** Fetches what is new and returns everything seen so far. Throws if the relay cannot be reached. */
export async function poll(channels: string[]): Promise<Entry[][]> {
  for (let more = channels.length > 0; more;) {
    const after = Object.fromEntries(channels.map(c => [c, logs.get(c)?.at(-1)?.seq ?? 0]));
    const got = await ask<{ found: Record<string, Entry[]>; more: boolean }>("/api/read", { after });
    for (const [channel, entries] of Object.entries(got.found)) {
      const log = logs.get(channel) ?? [];
      const last = log.at(-1)?.seq ?? 0;
      logs.set(channel, [...log, ...entries.filter(e => e.seq > last)]);
    }
    more = got.more;
  }
  return channels.map(c => logs.get(c) ?? []);
}
