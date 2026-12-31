// Do real notes from BNB Chain have the same shape as ours, and can we match note to commitment?
import { readFileSync } from "node:fs";
import "./node-wasm.mjs";
import { decodePayAddress, createUserKeyring, getPayAddressFromKeyring, deserializeResourcesPayload, initSdk } from "@anomaorg/anoma-app-sdk";
import { fromHex, toHex } from "@anomaorg/anoma-app-sdk/primitives";
import * as arm from "@anomaorg/arm-bindings";
await initSdk();
const ev = JSON.parse(readFileSync("real-events.json"));
const notes = ev.filter(e => e.eventName === "ResourcePayload");
const acts = ev.filter(e => e.eventName === "ActionExecuted");
console.log("real notes:", notes.length, "sizes:", [...new Set(notes.map(n => (n.args.blob.length - 2) / 2))]);
const LOGIC = "0xbcab4a348e091a47923a602d09d79077ff8a31f227355c9acdf628b6900db9f3";
for (const n of notes) {
  const a = acts.find(a => a.transactionHash === n.transactionHash && a.args.commitments.includes(n.args.tag));
  console.log(n.args.tag.slice(0, 12), "tag is a created commitment:", !!a, "| official program:", a?.args.createdLogicRefs[a.args.commitments.indexOf(n.args.tag)] === LOGIC);
}
// Our own note, encrypted the same way, for a size comparison and commitment calculation.
const k = createUserKeyring(), pub = decodePayAddress(getPayAddressFromKeyring(k));
const D = b => arm.Digest.fromBytes(b);
const r = arm.Resource.create(D(new Uint8Array(32).fill(1)), D(new Uint8Array(32).fill(2)), 25n, D(new Uint8Array(32).fill(3)), false, D(new Uint8Array(32).fill(4)), new arm.NullifierKeyCommitment(pub.nullifierKeyCommitment));
console.log("our commitment works:", r.commitment().toHex().length, r.commitment().toHex().slice(0, 12));
const t = performance.now();
let hits = 0; for (let i = 0; i < 50; i++) hits += (await deserializeResourcesPayload(k.encryptionKeyPair.privateKey, notes.map(n => ({ payload: n.args.blob, transactionHash: n.transactionHash, transactionTimestamp: 0, chainId: 56 })))).length;
console.log("trying to open", notes.length * 50, "real notes with a stranger's key: opened", hits, "in", Math.round(performance.now() - t) + "ms");
