// Walks back from the newest block until it finds real AnomaPay notes.
import { createPublicClient, http, parseAbi } from "viem";
import { bsc } from "viem/chains";
import { writeFileSync } from "node:fs";
const PA = "0x96F77C57a9fD3C3bD9fa249dEd3D81335BFD053b";
const events = parseAbi([
  "event TransactionExecuted(bytes32 indexed transactionId)",
  "event ActionExecuted(bytes32 actionTreeRoot, bytes32[] nullifiers, bytes32[] consumedLogicRefs, bytes32[] commitments, bytes32[] createdLogicRefs)",
  "event ResourcePayload(bytes32 indexed tag, uint256 index, bytes blob)",
  "event DiscoveryPayload(bytes32 indexed tag, uint256 index, bytes blob)",
]);
const c = createPublicClient({ chain: bsc, transport: http("https://56.rpc.thirdweb.com", { timeout: 9000, retryCount: 2 }) });
const now = await c.getBlockNumber(), end = Date.now() + 55000;
let at = now, asked = 0, failed = 0, found = [];
while (Date.now() < end && found.length < 12 && asked < 700) {
  const spans = Array.from({ length: 6 }, (_, i) => at - BigInt(i) * 1000n);
  const got = await Promise.all(spans.map(to => c.getLogs({ address: PA, events, fromBlock: to - 999n, toBlock: to }).catch(() => { failed++; return []; })));
  asked += 6; found.push(...got.flat()); at -= 6000n;
}
console.log("looked back", String(now - at), "blocks,", asked, "requests,", failed, "failed, events:", found.length);
for (const l of found.slice(0, 14)) console.log(l.eventName, l.blockNumber, l.transactionHash.slice(0, 12), l.eventName.endsWith("Payload") ? `tag ${l.args.tag.slice(0, 12)} i${l.args.index} ${(l.args.blob.length - 2) / 2} bytes` : l.eventName === "ActionExecuted" ? `commitments ${l.args.commitments.length} logic ${l.args.createdLogicRefs.map(x => x.slice(0, 10))}` : "");
writeFileSync("real-events.json", JSON.stringify(found, (_, v) => typeof v === "bigint" ? v.toString() : v, 1));
