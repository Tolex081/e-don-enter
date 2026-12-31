import "./node-wasm.mjs";
import { createUserKeyring, encodePayAddress, extractUserPublicKeys, initSdk } from "@anomaorg/anoma-app-sdk";
import bs58 from "bs58";
await initSdk();
const address = encodePayAddress(extractUserPublicKeys(createUserKeyring()));
console.error("address:", address.length, "characters, base58:", /^[1-9A-HJ-NP-Za-km-z]+$/.test(address));
const raw = bs58.decode(address);
console.log("https://anomapay.app/personal/pay/" + bs58.encode(Buffer.concat([Buffer.from(raw), Buffer.from("bsc:usdt|1.25")])));
