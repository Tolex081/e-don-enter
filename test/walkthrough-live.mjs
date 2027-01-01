// The real-money screens against the real BNB Chain. It reads only: nothing is paid or sent.
// Run: npm run build && node test/walkthrough-live.mjs [screenshots folder]
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { publicReaders } from "../server/chain.mjs";
import { startServer } from "../server/server.mjs";
const shots = process.argv[2], ok = t => console.log("PASS", t);
// Set SITE=https://... to use a site that is already online instead.
// Our own copy starts a few thousand blocks back, with AnomaPay's own count there, so this stays quick as the chain grows.
const recent = async () => {
  const readers = publicReaders(), block = (await readers.near.head()).block - 3000;
  return { ...readers, start: { block, count: await readers.near.count(block) } };
};
const server = process.env.SITE ? null : await startServer({ perMinute: 5000, readers: await recent() });
const base = server?.url ?? new URL(process.env.SITE).href; // 127.0.0.1 counts as secure, like https.
const browser = await chromium.launch({ channel: "chrome" });
const problems = [];
const phone = async () => {
  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  p.on("pageerror", e => problems.push(e.message));
  return p;
};
const press = (p, name) => p.getByRole("button", { name, exact: true }).click();
const shot = (p, n) => shots && p.screenshot({ path: `${shots}/${n}.png`, fullPage: true });
const fits = async p => assert((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, "sideways scrolling");
try {
  const t0 = Date.now(), look = async () => (await fetch(`${base}api/notes?after=0`)).json();
  let page = await look();
  for (let i = 0; i < 3 && page.age === null; i++) page = await look(); // The first connection can be slow.
  assert(page.age !== null && page.age < 45_000, `the chain copy is not fresh: ${JSON.stringify(page).slice(0, 200)}`);
  ok(`server read BNB Chain up to block ${page.upTo} in ${Date.now() - t0}ms; its view is ${Math.round(page.age / 1000)}s old`);

  const owner = await phone();
  await owner.goto(base); await owner.getByText("Real money.").waitFor(); await shot(owner, "30-home");
  await owner.goto(base + "#/owner");
  await owner.getByLabel("Shop name").fill("Ade Phones");
  await owner.getByLabel("First attendant's name").fill("Musa");
  await press(owner, "Create shop");
  const words = await owner.locator(".words li").allInnerTexts();
  assert.equal(words.length, 12); await fits(owner); await shot(owner, "31-words");
  await press(owner, "I have written them down");
  const asked = (await owner.locator(".field > span:first-child").allInnerTexts()).map(x => Number(x.match(/\d+/)[0]));
  await owner.getByLabel(`Word ${asked[0]}`, { exact: true }).fill("wrong"); await press(owner, "Finish");
  await owner.getByText("Those don't match").waitFor();
  for (const n of asked) await owner.getByLabel(`Word ${n}`, { exact: true }).fill(words[n - 1]);
  await press(owner, "Finish"); await owner.getByRole("heading", { name: "Attendants" }).waitFor();
  await owner.getByText("20 addresses left").waitFor(); await shot(owner, "32-owner");
  ok("owner must save 12 words before inviting anyone");

  const key = await owner.evaluate(() => JSON.parse(localStorage.getItem("ede-live:owner")).attendants[0].key);
  const staff = await phone();
  await staff.goto(`${base}#/join/${key}`); await press(staff, "Join the shop");
  await staff.getByLabel("How much is the customer paying?").fill("1.25"); await press(staff, "Show QR code");
  await staff.getByText("Has it entered?").waitFor(); await staff.waitForTimeout(3500);
  await staff.getByText("Has it entered?").waitFor(); assert.equal(await staff.getByText("Act as the customer").count(), 0);
  await fits(staff); await shot(staff, "33-staff");
  ok("attendant's phone is watching the real blockchain and says nothing has entered");

  const { address, index } = await staff.evaluate(() => { const s = JSON.parse(localStorage.getItem("ede-live:staff")); const sale = s.sales[0]; return s.slots.find(x => x.index === sale.index); });
  const cust = await phone();
  await cust.goto(`${base}#/pay/${address}/USDT/1250000000000000000/${Date.now() + 9e5}/Ade%20Phones`);
  const link = await cust.getByRole("link", { name: /with AnomaPay/ }).getAttribute("href");
  await fits(cust); await shot(cust, "34-pay");
  // AnomaPay's site can take a while, so it loads while everything else carries on.
  const anomaPay = (async () => {
  await cust.goto(link, { waitUntil: "domcontentloaded", timeout: 60_000 }); 
  await cust.getByText("Pay the requested amount").waitFor({ timeout: 60_000 }).catch(async () => {
    await shot(cust, "35-anomapay");
    throw new Error(`AnomaPay's page did not show the request. It says: ${(await cust.locator("body").innerText()).slice(0, 400)}`);
  });
  const text = await cust.locator("body").innerText(); assert.match(text, /BNB Chain/); assert.match(text, /USDT/);
  await cust.waitForTimeout(1500); await shot(cust, "35-anomapay");
  ok(`AnomaPay's real app opens the request for sale ${index}: ${text.replace(/\s+/g, " ").slice(0, 110)}`);
  })().then(() => null, e => e);

  // From here the money is made up, and typed straight into these two browsers. Nothing is on the blockchain.
  const paid = { id: "0x" + "1".repeat(64), token: "0x55d398326f99059ff775485246999027b3197955", amount: "1250000000000000000", at: Date.now() };
  const put = (p, name) => p.evaluate(([name, paid]) => {
    const seen = JSON.parse(localStorage.getItem("ede-live:seen") ?? "{}");
    localStorage.setItem("ede-live:seen", JSON.stringify({ ...seen, [name]: { upTo: seen[name]?.upTo ?? 0, payments: [paid] } }));
  }, [name, paid]);
  // A check already under way can write over what we typed, so type it again until the screen shows it.
  const until = async (p, name, text) => {
    for (let i = 0; i < 8; i++) {
      await put(p, name);
      if (await p.getByText(text).waitFor({ timeout: 4000 }).then(() => true, () => false)) return;
    }
    throw new Error(`"${text}" never showed. The screen says: ${(await p.locator("main").innerText()).slice(0, 200)}`);
  };
  await until(staff, address, "E don enter!"); await staff.waitForTimeout(900); await shot(staff, "37-green");
  await owner.locator(".tabs a", { hasText: "Sales" }).click();
  await until(owner, "owner:" + address, "Ready to collect");
  await press(owner, "Collect 1.25\u00a0USDT");
  const claim = await owner.getByRole("link", { name: "Open AnomaPay" }).getAttribute("href");
  assert.match(claim, /^https:\/\/anomapay\.app\/personal\/claim\/[1-9A-HJ-NP-Za-km-z]{40,46}$/);
  assert(!(await staff.evaluate(() => JSON.stringify({ ...localStorage }))).includes(claim.split("/").at(-1)));
  await fits(owner); await shot(owner, "38-collect");
  ok("with made-up money: attendant goes green, and only the owner gets a way to collect it");

  const demo = await phone(); await demo.goto(base + "demo/"); await demo.getByText("Pretend money only").waitFor();
  assert.equal(await demo.getByText("Real money.").count(), 0);
  await owner.goto(base + "demo/#/owner"); await owner.getByText("Set up your shop").waitFor();
  ok("the demo is separate and cannot see the real shop");

  const lost = await phone(); await lost.goto(base + "#/owner");
  await press(lost, "I already have a shop and its 12 words");
  await lost.getByLabel("Your 12 words, in order").fill(words.join(" ")); await press(lost, "Bring back my shop");
  await lost.getByRole("heading", { name: "Ade Phones" }).waitFor(); await lost.getByText("1.25").waitFor(); await shot(lost, "36-restored");
  ok("a new phone brings back the shop, attendant and sale from the 12 words");
  const wrong = await anomaPay;
  if (wrong) throw wrong;
  assert.deepEqual(problems, []); ok("no browser errors");
} finally { await browser.close(); await server?.close(); }
