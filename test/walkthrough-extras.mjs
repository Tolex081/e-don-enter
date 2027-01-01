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
  await visitor.getByRole("link", { name: "See what this hides" }).click();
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
  await owner.goto(t.base + "#/owner");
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
  await owner.getByText("10.80 USDT (₦15,000)").waitFor();
  await press(staff, "New sale");
  await press(staff, "Type it in USDT instead");
  await shop.start("25");
  await staff.getByText("Waiting for 25 USDT. ").waitFor();
  await press(staff, "Pay 25 USDT");
  await staff.getByText("E don enter!").waitFor();
  await press(staff, "New sale");
  ok("priced in naira, paid in USDT, and everyone sees both amounts");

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
  // NEXT

  await t.fits({ visitor, owner, staff, customer });
  t.clean();
} finally { await t.stop(); }
