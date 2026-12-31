// Phase 1 check: can a phone that only holds "watch" keys confirm one sale,
// without seeing other sales and without holding any spending key?
// Runs offline with made-up keys. No real money.
import "./node-wasm.mjs";
import assert from "node:assert/strict";
import {
  createUserKeyringFromIkm, decodePayAddress, encodePayAddress,
  extractUserPublicKeys, deserializeResourcesPayload, initSdk,
} from "@anomaorg/anoma-app-sdk";
import { fromBase64, generateRandomBytes, toHex } from "@anomaorg/anoma-app-sdk/primitives";
import * as arm from "@anomaorg/arm-bindings";

await initSdk();
const USDT = "0x55d398326f99059ff775485246999027b3197955"; // USDT on BNB Chain, 18 decimals
const FORWARDER = "0x" + "11".repeat(20);

const u64 = n => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
const bytes = hex => Buffer.from(hex.slice(2), "hex");
const vec = b => Buffer.concat([u64(b.length), b]);

// Try the field orders the payload could use; the SDK's own decoder decides.
function plaintext(quantity, keys) {
  const q = Buffer.alloc(16); q.writeBigUInt64LE(quantity & (2n ** 64n - 1n)); q.writeBigUInt64LE(quantity >> 64n, 8);
  const z = n => Buffer.alloc(32, n);
  const resource = Buffer.concat([z(1), z(2), q, z(3), Buffer.from([0]), z(4), Buffer.from(keys.nullifierKeyCommitment), z(5)]);
  return Buffer.concat([resource, vec(bytes(FORWARDER)), vec(bytes(USDT))]);
}
// What a customer's app does: it only knows the public pay address.
function pay(payAddress, quantity) {
  const keys = decodePayAddress(payAddress);
  const sender = arm.SecretKey.random();
  const c = arm.Ciphertext.encrypt(plaintext(quantity, keys), new arm.PublicKey(keys.encryptionPublicKey), sender);
  return { payload: toHex(new Uint8Array(c.inner())), transactionHash: "0xtest", transactionTimestamp: 0, chainId: 56 };
}

// Owner's phone: one master secret, one separate keyring per sale.
const master = generateRandomBytes(32);
const sale = id => createUserKeyringFromIkm(master, `e-don-enter:sale:${id}`);
const s1 = sale(1), s2 = sale(2);
const address = k => encodePayAddress(extractUserPublicKeys(k));
assert.notEqual(address(s1), address(s2));
assert.equal(address(s1), address(sale(1)));
console.log("PASS each sale has its own address, and the owner can recreate it");

// Attendant's side gets ONLY this for sale 1.
const watch = { address: address(s1), discovery: s1.discoveryKeyPair.privateKey, encryption: s1.encryptionKeyPair.privateKey };

const amount = 25n * 10n ** 18n;
const chain = [pay(address(s1), amount), pay(address(s2), 900n * 10n ** 18n)];
const seen = await deserializeResourcesPayload(watch.encryption, chain);
console.log("attendant sees:", seen.map(r => ({ amount: String(r.encoded.quantity), token: r.erc20TokenAddress, temp: r.encoded.isEphemeral })));
assert.equal(seen.length, 1);
assert.equal(BigInt(seen[0].encoded.quantity), amount);
assert.equal(seen[0].erc20TokenAddress.toLowerCase(), USDT);
assert.deepEqual(new Uint8Array(fromBase64(seen[0].encoded.nkCommitment)), new Uint8Array(extractUserPublicKeys(s1).nullifierKeyCommitment));
console.log("PASS watch keys read the exact amount and token for sale 1");
console.log("PASS watch keys cannot read sale 2");

const held = [watch.discovery, watch.encryption].map(toHex);
for (const secret of [s1.authorityKeyPair.privateKey, s1.nullifierKeyPair.nk, master]) assert(!held.includes(toHex(secret)));
const viaNullifier = () => seen[0].resource.nullifier(new arm.NullifierKey(watch.encryption));
assert.throws(viaNullifier);
console.log("PASS the two spending keys are not in the watch set, and a watch key is rejected in place of one");
