// Everything added in January 2027, on separate phones, with pretend money.
// Run: npm run build && node test/walkthrough-extras.mjs [screenshots folder]
import assert from "node:assert/strict";
import { openShop, phones } from "./phones.mjs";

const t = await phones(process.argv[2]);
const { press, ok } = t;
const shot = (p, name) => t.shot(p, name, true);
try {
  const visitor = await t.phone();
  await visitor.goto(t.base);
  const scene = visitor.getByRole("group", { name: "Try a pretend sale" });
  // Left alone it plays by itself. A mouse over it hands it to the visitor.
  await scene.getByText("E don enter!").waitFor({ timeout: 8000 });
  await scene.hover();
  await scene.getByRole("button", { name: "Play again" }).click();
  await scene.getByText("Has it entered?").waitFor();
  await scene.getByText("342 USDT").waitFor();
  await visitor.waitForTimeout(3000);
  await scene.getByRole("button", { name: "Pay", exact: true }).click();
  await scene.getByText("E don enter!").waitFor();
  await scene.getByText("354 USDT").waitFor();
  await scene.getByRole("button", { name: "Play again" }).click();
  await scene.getByText("Has it entered?").waitFor();
  assert.equal(await visitor.evaluate(() => Object.keys(localStorage).length), 0);
  await t.fits({ home: visitor });
  await visitor.setViewportSize({ width: 390, height: 844 });
  ok("home page plays one pretend sale and saves nothing");
  for (const [i, title] of ["Type the price", "Show the code", "They pay in private", "E don enter!"].entries()) {
    await visitor.evaluate(n => { const r = document.querySelector(".sale-story").getBoundingClientRect(); scrollTo(0, scrollY + r.top + r.height * (0.02 + n * 0.245)); }, i);
    await visitor.locator(".tells .now", { hasText: title }).waitFor();
  }
  await visitor.getByRole("button", { name: "Stop moving" }).click();
  assert.equal(await visitor.locator(".belt").evaluate(e => getComputedStyle(e).animationPlayState), "paused");
  await visitor.getByRole("button", { name: "Start moving" }).click();
  ok("one pinned phone shows a whole sale as the page scrolls, and the movement can be stopped");
  await visitor.getByRole("link", { name: "See what this hides" }).click();
  await visitor.getByRole("heading", { name: "What can your attendant see?" }).waitFor();
  await visitor.waitForFunction(() => scrollY === 0);
  await visitor.getByText("4,812.50 USDT").waitFor();
  await shot(visitor, "50-compare-plain");
  await visitor.getByLabel("E Don Enter", { exact: true }).check();
  await visitor.getByText("25 USDT entered").waitFor();
  assert.equal(await visitor.getByText("4,812.50 USDT").count(), 0);
  assert.equal(await visitor.getByText("Hidden", { exact: true }).count(), 4);
  await visitor.waitForTimeout(600);
  await shot(visitor, "51-compare-ours");
  ok("comparison shows what an ordinary wallet gives away, then hides all but the sale");

  const shop = await openShop(t);
  const { owner, staff } = shop;
  await t.tab(owner, "Prices");
  await owner.getByLabel("My prices are in").selectOption("NGN");
  await owner.getByText("1 USDT is about ₦1,388.94").waitFor();
  await shot(owner, "52-prices");
  await press(owner, "Save prices");
  const naira = staff.getByLabel("How much is the customer paying, in Nigerian naira?");
  await naira.fill("15000");
  await staff.getByText("10.80 USDT").waitFor();
  await shot(staff, "53-naira");
  await press(staff, "Show QR code");
  await staff.getByText("Waiting for 10.80 USDT (₦15,000)").waitFor();
  const customer = await t.phone();
  await customer.goto(await t.scan(staff));
  await customer.getByText("This is ₦15,000 at the shop's rate.").waitFor();
  await shot(customer, "54-naira-customer");
  await press(staff, "Pay 10.80 USDT");
  await staff.getByText("10.80 USDT (₦15,000) entered").waitFor();
  await shot(staff, "55-naira-paid");
  await t.tab(owner, "Sales");
  await owner.getByText("10.80 USDT (₦15,000)").waitFor();
  await owner.getByText("1 sale priced in Nigerian naira").waitFor();
  await press(staff, "New sale");
  await press(staff, "Type it in USDT instead");
  await shop.start("25");
  await staff.getByText("Waiting for 25 USDT. ").waitFor();
  await press(staff, "Pay 25 USDT");
  await staff.getByText("E don enter!").waitFor();
  await press(staff, "New sale");
  ok("priced in naira, paid in USDT, and everyone sees both amounts");

  await t.tab(owner, "Prices");
  await owner.getByLabel("My own rate").check();
  await owner.getByLabel("1 USDT in Nigerian naira").fill("1,500");
  await press(owner, "Save prices");
  await staff.getByText("₦1,500, the owner's rate").waitFor();
  await naira.fill("15000");
  await staff.getByText("10 USDT", { exact: true }).waitFor();
  await owner.getByLabel("My prices are in").selectOption("");
  await press(owner, "Save prices");
  await staff.getByLabel("How much is the customer paying?", { exact: true }).waitFor();
  ok("owner's own rate and switching the currency off both reach the attendant");

  await t.tab(owner, "Attendants");
  await owner.getByLabel("Add another attendant").fill("Bola");
  await press(owner, "Add");
  await press(owner, "Invite Bola");
  const bola = await t.phone(), old = await t.scan(owner);
  await bola.goto(old);
  await press(bola, "Join the shop");
  await shop.start("7", bola);
  await press(owner, "Make a new link");
  await shot(owner, "56-new-link");
  await owner.getByRole("button", { name: "Make a new link" }).last().click();
  await owner.getByText("Stopped. Their past sales stay in your list.").waitFor();
  await press(bola, "Pay 7 USDT");
  await bola.getByText("E don enter!").waitFor();
  await press(bola, "New sale");
  await bola.getByText("The owner has stopped this phone").waitFor();
  await shot(bola, "57-stopped");
  const late = await t.phone();
  await late.goto(old);
  await late.getByText("The shop owner has stopped this link.").waitFor();
  await press(owner, "Invite Bola");
  await bola.goto(await t.scan(owner));
  await press(bola, "Join the shop");
  await shop.start("8", bola);
  await shot(owner, "58-attendants");
  ok("old link ends after the sale on screen, and the new link works");
  // NEXT

  await t.fits({ visitor, owner, staff, customer });
  t.clean();
} finally { await t.stop(); }
