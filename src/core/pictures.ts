// The picture code: six market pictures on the attendant's phone that the customer taps on theirs.
//
// Six pictures are easy to guess (8 x 8 x 8 x 8 x 8 x 8 = 262,144), so the pictures are never used as a key and never sent.
// The first two only say which mailbox to meet in. The two phones then run a password-based key exchange
// (the idea of CPace, on ristretto255): whoever reads the mailbox, our server included, learns nothing it can test
// guesses against later, and someone joining in gets one guess per try. The attendant's phone allows few tries per code.
import { hashToRistretto255, RistrettoPoint, ed25519 } from "@noble/curves/ed25519";
import { bytesToNumberLE } from "@noble/curves/abstract/utils";
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex, concatBytes, utf8ToBytes } from "@noble/hashes/utils";
import { fromUrl, randomBytes, seal, toUrl, unseal } from "../pay/relay";

export const PICTURES = 8, LENGTH = 6, MEET = 2;
export type Code = readonly number[];
type Point = ReturnType<typeof hashToRistretto255>;

export const newCode = (): Code => [...randomBytes(LENGTH)].map(b => b % PICTURES);

const secret = () => bytesToNumberLE(randomBytes(64)) % (ed25519.CURVE.n - 1n) + 1n;
/** Both phones start from a point that depends on the pictures, the mailbox and this one try. */
const startFrom = (code: Code, mailbox: string, id: Uint8Array) =>
  hashToRistretto255(utf8ToBytes(`${mailbox}:${bytesToHex(id)}:${code.join("")}`), { DST: "e-don-enter:pictures:v1" });
const keyOf = (mailbox: string, id: Uint8Array, hello: Uint8Array, answer: Uint8Array, shared: Point) =>
  toUrl(sha256(concatBytes(utf8ToBytes(`e-don-enter:pictures:v1:${mailbox}:`), id, hello, answer, shared.toRawBytes())));

const HELLO = 1, ANSWER = 2, ID = 16, POINT = 32, HEAD = 1 + ID + POINT;
function readBlob(blob: string, kind: number) {
  try {
    const all = fromUrl(blob);
    if (all[0] !== kind || all.length < HEAD) return null;
    const bytes = all.slice(1 + ID, HEAD), point = RistrettoPoint.fromHex(bytes);
    return point.equals(RistrettoPoint.ZERO) ? null : { id: all.slice(1, 1 + ID), bytes, point, rest: toUrl(all.slice(HEAD)) };
  } catch { return null; }
}

/** The customer's phone starts. `open` returns undefined for an answer made with other pictures. */
export function sayHello(code: Code, mailbox: string) {
  const id = randomBytes(ID), x = secret(), hello = startFrom(code, mailbox, id).multiply(x).toRawBytes();
  return {
    blob: toUrl(concatBytes(Uint8Array.of(HELLO), id, hello)),
    isMine: (blob: string) => { const a = readBlob(blob, ANSWER); return !!a && bytesToHex(a.id) === bytesToHex(id); },
    open(blob: string): unknown {
      const a = readBlob(blob, ANSWER);
      return a ? unseal(keyOf(mailbox, id, hello, a.bytes, a.point.multiply(x)), a.rest) : undefined;
    },
  };
}

/** The attendant's phone answers a hello. Returns null if it isn't one. */
export function answerHello(code: Code, mailbox: string, blob: string, message: string): string | null {
  const h = readBlob(blob, HELLO);
  if (!h) return null;
  const y = secret(), answer = startFrom(code, mailbox, h.id).multiply(y).toRawBytes();
  return toUrl(concatBytes(Uint8Array.of(ANSWER), h.id, answer, fromUrl(seal(keyOf(mailbox, h.id, h.bytes, answer, h.point.multiply(y)), message))));
}
