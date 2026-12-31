import { createPublicClient, erc20Abi, http, parseAbi } from "viem";
import { bsc } from "viem/chains";
const c = createPublicClient({ chain: bsc, transport: http("https://bsc-rpc.publicnode.com", { timeout: 9000 }) });
const abi = parseAbi(["function commitmentCount() view returns (uint256)", "function commitmentTreeCount() view returns (uint256)", "function isEmergencyStopped() view returns (bool)", "function paused() view returns (bool)", "function version() view returns (string)"]);
for (const [name, address] of [["new", "0x96F77C57a9fD3C3bD9fa249dEd3D81335BFD053b"], ["staging", "0xcabd94195d47f978d366d4eecf8d464fd1cedee4"]])
  for (const { name: fn } of abi) console.log(name, fn, await c.readContract({ address, abi, functionName: fn }).then(String, e => "- " + (e.shortMessage ?? "").split("\n")[0].slice(0, 60)));
for (const [name, f] of [["new forwarder", "0x4902fDf89CaA9F5957892367FE6ef2fa65Daa607"], ["legacy forwarder", "0xDe6A308ed57AF26BFf059e6C550BD4908aC1840e"], ["staging forwarder", "0x3434F865e2e56c5Fb889CC935Dd4d0c087C4F916"]])
  for (const [s, t] of [["USDT", "0x55d398326f99059ff775485246999027b3197955"], ["USDC", "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d"]])
    console.log(name, "holds", Number(await c.readContract({ address: t, abi: erc20Abi, functionName: "balanceOf", args: [f] })) / 1e18, s);
