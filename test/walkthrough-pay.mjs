// The customer's page and the owner's gather step, on separate phones.
// Run: npm run build && node test/walkthrough-pay.mjs [screenshots folder]
import assert from "node:assert/strict";
import { openShop, phones } from "./phones.mjs";

const t = await phones(process.argv[2]);
const { press, ok } = t;
const shot = (p, name) => t.shot(p, name, true);
try {
  const shop = await openShop(t);
  const { owner, staff } = shop;
  const start = async amount => { await shop.start(amount); return t.scan(staff); };
  const green = () => staff.getByText("E don enter!").waitFor({ timeout: 8000 });

  const link = await start("25");
  const cust = await t.phone();
  await cust.goto(link);
  await cust.getByText("Who can see this payment?").waitFor();
  await cust.getByText("Pay Ade Phones").waitFor();
  await shot(cust, "20-review");
  ok("customer scans with their own phone and sees the shop, the amount and who can see what before paying");

  await cust.getByLabel("Not enough money").check();
  await press(cust, "Pay 25\u00a0USDT privately");
  await cust.getByText("No money left your account").waitFor();
  await shot(cust, "21-no-money");
  await cust.getByLabel("Customer says no").check();
  await press(cust, "Try again");
  await cust.getByText("You didn't approve the payment").waitFor();
  await staff.waitForTimeout(1600);
  assert.equal(await staff.getByText("E don enter!").count(), 0);
  ok("a failed or refused payment sends nothing, and the shop stays waiting");

  await cust.getByLabel("It works").check();
  await press(cust, "Try again");
  await cust.getByText("Hide the details from the public").waitFor();
  await cust.waitForTimeout(1500);
  await shot(cust, "22-working");
  await cust.getByText("USDT sent").waitFor();
  await shot(cust, "23-sent");
  await green();
  ok("a good payment turns the attendant's screen green");

  // Even if it can't ask the shop, the page remembers what this phone did.
  await cust.route("**/api/read", r => r.abort("internetdisconnected"));
  await cust.reload();
  await cust.getByText("may have already sent").waitFor();
  assert.equal(await cust.getByRole("button", { name: /privately/ }).count(), 0);
  await cust.unroute("**/api/read");
  await cust.getByText("This sale is paid").waitFor();
  const other = await t.phone();
  await other.goto(link);
  await other.getByText("This sale is paid").waitFor();
  assert.equal(await other.getByRole("button", { name: /privately/ }).count(), 0);
  ok("opening the same link again warns before paying twice, and on any phone says the sale is paid");
  await press(staff, "New sale");

  const cust2 = await t.phone();
  await cust2.goto(await start("10"));
  await cust2.getByLabel("Connection drops").check();
  await press(cust2, "Pay 10\u00a0USDT privately");
  await cust2.getByText("Don't pay again yet").waitFor();
  await shot(cust2, "24-unknown");
  await green();
  ok("a dropped connection says don't pay again, and the shop still sees the money");
  await press(staff, "New sale");

  const third = await start("5");
  const old = third.replace(/\/\d{13}\//, "/1600000000000/");
  const cust3 = await t.phone();
  await cust3.goto(old);
  await cust3.getByText("This payment link is too old").waitFor();
  await cust3.goto("about:blank");
  await cust3.goto(third.slice(0, 120));
  await cust3.getByText("This payment link is not complete").waitFor();
  ok("old and damaged links are refused");

  await t.tab(owner, "Sales");
  await press(owner, "See the fee for USDT");
  await owner.getByText("You will have").waitFor();
  await owner.getByText("34.80\u00a0USDT more").waitFor();
  await shot(owner, "25-gather");
  await press(owner, "Not now");
  await press(owner, "See the fee for USDT");
  await press(owner, "Pay fee and gather");
  await owner.locator(".gather strong", { hasText: "34.80" }).waitFor();
  assert.equal(await owner.getByText("See the fee").count(), 0);
  await owner.reload();
  await owner.locator(".gather strong", { hasText: "34.80" }).waitFor();
  await shot(owner, "26-gathered");
  ok("owner sees the fee before gathering, and the same money can't be gathered twice");

  await cust.goto("about:blank");
  await cust.goto(third);
  await cust.getByText("Who can see this payment?").waitFor();
  await t.fits({ customer: cust, owner });
  t.clean();
} finally { await t.stop(); }
process.exit(0);
