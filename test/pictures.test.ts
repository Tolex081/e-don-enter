import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { startServer } from "../server/server.mjs";
import { answerHello, LENGTH, newCode, PICTURES, sayHello } from "../src/core/pictures";
import { CODE_LIFE_MS, lookUp, MAX_ANSWERS, offer } from "../src/pay/pictures";
import { fromUrl, toUrl } from "../src/pay/relay";
import { names } from "../src/ui/Goods";

let relay: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => { relay = await startServer({ perMinute: 100_000 }); process.env.RELAY_URL = relay.url; });
afterAll(() => relay.close());

const code = [0, 1, 2, 3, 4, 5], sale = "#/pay/the-sale";
/** Same mailbox (the first two pictures), different secret. */
const wrong = (right: readonly number[]) => right.map((n, i) => (i === 5 ? (n + 1) % PICTURES : n));

it("every picture has a drawing, and codes use all of them", () => {
  expect(names).toHaveLength(PICTURES);
  const used = new Set(Array.from({ length: 200 }, newCode).flat());
  expect([...used].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(newCode()).toHaveLength(LENGTH);
});

it("the right pictures open the sale, and nothing else does", () => {
  const hello = sayHello(code, "box"), reply = answerHello(code, "box", hello.blob, sale)!;
  expect(hello.isMine(reply)).toBe(true);
  expect(hello.open(reply)).toBe(sale);
  expect(hello.open(answerHello(wrong(code), "box", hello.blob, sale)!), "other pictures").toBeUndefined();
  expect(hello.open(answerHello(code, "elsewhere", hello.blob, sale)!), "another mailbox").toBeUndefined();
  expect(sayHello(code, "box").isMine(reply), "another customer").toBe(false);
  expect(sayHello(code, "box").open(reply)).toBeUndefined();
});

it("the messages say nothing about the pictures or the sale", () => {
  const a = sayHello(code, "box"), b = sayHello(code, "box");
  expect(a.blob).not.toBe(b.blob);
  expect(Buffer.from(fromUrl(answerHello(code, "box", a.blob, sale)!)).toString("latin1")).not.toContain("the-sale");
  // Every possible code must be able to make a message of the same shape, so its length gives nothing away.
  expect(new Set(Array.from({ length: 50 }, () => sayHello(newCode(), "box").blob.length)).size).toBe(1);
});

it("damaged and made-up messages are refused", () => {
  const { blob } = sayHello(code, "box"), bytes = fromUrl(blob);
  const zero = bytes.slice(); zero.fill(0, 17);
  const bad = bytes.slice(); bad.fill(255, 17);
  for (const b of [toUrl(zero), toUrl(bad), toUrl(bytes.slice(0, 30)), "", "!!", answerHello(code, "box", blob, sale)!])
    expect(answerHello(code, "box", b, sale)).toBeNull();
});

it("two phones meet through the relay, and a wrong code finds nothing", async () => {
  const host = offer();
  await host.listen(sale);
  let going = true;
  const listening = (async () => { while (going) { await host.listen(sale); await new Promise(r => setTimeout(r, 50)); } })();
  const pictures = host.code();
  expect(await lookUp(pictures)).toBe(sale);
  expect(await lookUp(wrong(pictures), 1500)).toBeNull();
  going = false;
  await listening;
});

it("guessing changes the pictures after a few tries", async () => {
  const host = offer(), first = host.code();
  await host.listen(sale);
  for (let i = 0; i < MAX_ANSWERS; i++) void lookUp(wrong(first), 200).catch(() => null);
  await new Promise(r => setTimeout(r, 400));
  await host.listen(sale);
  // All the tries are used up, so even the right pictures get no answer now.
  const late = lookUp(first, 1500);
  await new Promise(r => setTimeout(r, 200));
  await host.listen(sale);
  expect(host.code()).not.toEqual(first);
  expect(await late).toBeNull();
});

it("pictures change by themselves after a while", async () => {
  const host = offer(), first = host.code(), now = Date.now();
  vi.spyOn(Date, "now").mockReturnValue(now + CODE_LIFE_MS + 1000);
  await host.listen(sale);
  vi.restoreAllMocks();
  expect(host.code()).not.toEqual(first);
});
