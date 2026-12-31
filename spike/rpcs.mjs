import { createPublicClient, http, parseAbi } from "viem";
import { bsc } from "viem/chains";
const PA = "0x96F77C57a9fD3C3bD9fa249dEd3D81335BFD053b";
const events = parseAbi(["event ResourcePayload(bytes32 indexed tag, uint256 index, bytes blob)"]);
await Promise.all(["https://bsc-rpc.publicnode.com", "https://bsc.drpc.org", "https://binance.llamarpc.com", "https://bsc.meowrpc.com", "https://bsc.rpc.blxrbdn.com", "https://56.rpc.thirdweb.com", "https://bsc.blockrazor.xyz", "https://bsc-mainnet.public.blastapi.io", "https://bsc-mainnet.nodereal.io/v1/64a9df0874fb4a93b9d0a3849de012d3", "https://bsc.api.onfinality.io/public"].filter(u => !u.includes("nodereal")).map(async url => {
  const c = createPublicClient({ chain: bsc, transport: http(url, { timeout: 8000, retryCount: 0 }) });
  const out = [url];
  try {
    const now = await c.getBlockNumber();
    for (const [ago, span] of [[20000n, 1000n], [200000n, 1000n], [200000n, 9999n]]) {
      try { const l = await c.getLogs({ address: PA, events, fromBlock: now - ago, toBlock: now - ago + span }); out.push(`ago ${ago} span ${span}: ok ${l.length}`); }
      catch (e) { out.push(`ago ${ago} span ${span}: ${(e.details ?? e.shortMessage ?? e.message).slice(0, 70)}`); }
    }
  } catch (e) { out.push("down: " + (e.details ?? e.shortMessage ?? e.message).slice(0, 80)); }
  console.log(out.join("\n   "));
}));
