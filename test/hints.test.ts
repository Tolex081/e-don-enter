import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { sha256 } from "@noble/hashes/sha2";
import { utf8ToBytes } from "@noble/hashes/utils";
import { startServer } from "../server/server.mjs";
import { heard, tell } from "../src/pay/hints";
import { channelOf, post, seal, toUrl } from "../src/pay/relay";

let relay: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => { relay = await startServer(); process.env.RELAY_URL = relay.url; });
afterAll(() => relay.close());

it("hints reach only the right sale, and anything strange is ignored", async () => {
  tell("address-one", "opened");
  tell("address-one", "opened");
  await vi.waitFor(async () => expect([...await heard("address-one")]).toEqual(["opened"]));
  expect((await heard("address-two")).size).toBe(0);
  const key = toUrl(sha256(utf8ToBytes("e-don-enter:hint:address-one")));
  for (const odd of [null, 5, { hint: "refunded" }, { hint: { toString: "x" } }, []]) await post(channelOf(key), seal(key, odd));
  await post(channelOf(key), "notsealed");
  tell("address-one", "paying");
  await vi.waitFor(async () => expect([...await heard("address-one")]).toEqual(["opened", "paying"]));
});
