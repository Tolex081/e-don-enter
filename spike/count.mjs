// Does the contract's own counter match the notes in its events? If so, we can prove we missed nothing.
// Usage: node count.mjs real-events.json. One request at a time, because the free service has strict limits.
import { readFileSync } from "node:fs";
import { createPublicClient, http, parseAbi } from "viem";
import { bsc } from "viem/chains";
const PA = "0x96F77C57a9fD3C3bD9fa249dEd3D81335BFD053b";
const abi = parseAbi(["function commitmentCount() view returns (uint256)",
  "event ActionExecuted(bytes32 actionTreeRoot, bytes32[] nullifiers, bytes32[] consumedLogicRefs, bytes32[] commitments, bytes32[] createdLogicRefs)"]);
const c = createPublicClient({ chain: bsc, transport: http("https://56.rpc.thirdweb.com", { timeout: 9000, retryCount: 4, retryDelay: 700 }) });
const count = blockNumber => c.readContract({ address: PA, abi, functionName: "commitmentCount", blockNumber }).catch(e => e.shortMessage);
const seen = JSON.parse(readFileSync(process.argv[2])).map(e => BigInt(e.blockNumber)).sort((x, y) => (x < y ? -1 : 1));
const from = seen[0] - 1n, to = seen.at(-1), stop = Date.now() + 50_000;
console.log("blocks", from, "to", to, "counter", await count(from), "->", await count(to));
let made = 0, asked = 0, f = from + 1n;
for (; f <= to && Date.now() < stop; f += 1000n) {
  const toBlock = f + 999n > to ? to : f + 999n;
  const logs = await c.getContractEvents({ address: PA, abi, eventName: "ActionExecuted", fromBlock: f, toBlock });
  made += logs.flatMap(l => l.args.commitments).length; asked++;
  await new Promise(r => setTimeout(r, 200));
}
console.log(f > to ? "whole range read" : `stopped at ${f}`, "in", asked, "requests; notes in events:", made);
