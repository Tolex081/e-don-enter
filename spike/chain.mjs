// Reads AnomaPay's real events on BNB Chain. Read-only: no wallet, no money.
import { createPublicClient, http, parseAbi, toEventSelector } from "viem";
import { bsc } from "viem/chains";
const PA = "0x96F77C57a9fD3C3bD9fa249dEd3D81335BFD053b";
const abi = parseAbi([
  "event TransactionExecuted(bytes32 indexed transactionId)",
  "event ActionExecuted(bytes32 actionTreeRoot, bytes32[] nullifiers, bytes32[] consumedLogicRefs, bytes32[] commitments, bytes32[] createdLogicRefs)",
  "event ResourcePayload(bytes32 indexed tag, uint256 index, bytes blob)",
  "event DiscoveryPayload(bytes32 indexed tag, uint256 index, bytes blob)",
]);
for (const url of ["https://bsc-rpc.publicnode.com", "https://bsc.drpc.org", "https://bsc-dataseed.bnbchain.org", "https://1rpc.io/bnb"]) {
  const c = createPublicClient({ chain: bsc, transport: http(url, { timeout: 9000, retryCount: 0 }) });
  try {
    const now = await c.getBlockNumber();
    const code = await c.getCode({ address: PA });
    console.log(url, "block", now, "contract bytes", code ? (code.length - 2) / 2 : 0);
    for (const span of [40000n, 9000n, 2000n, 400n]) {
      const t = performance.now();
      try {
        const logs = await c.getLogs({ address: PA, events: abi, fromBlock: now - span, toBlock: now });
        const n = {}; for (const l of logs) n[l.eventName] = (n[l.eventName] ?? 0) + 1;
        console.log("  last", span, "blocks:", JSON.stringify(n), Math.round(performance.now() - t) + "ms");
        const p = logs.filter(l => l.eventName === "ResourcePayload").at(-1);
        if (p) console.log("  latest note: block", p.blockNumber, "tx", p.transactionHash, "index", p.args.index, "bytes", (p.args.blob.length - 2) / 2);
        break;
      } catch (e) { console.log("  span", span, "refused:", (e.details ?? e.shortMessage ?? e.message).slice(0, 110)); }
    }
  } catch (e) { console.log(url, "failed:", (e.shortMessage ?? e.message).slice(0, 110)); }
}
