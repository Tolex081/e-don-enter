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
  // NEXT

  await t.fits({ visitor, owner: shop.owner, staff: shop.staff });
  t.clean();
} finally { await t.stop(); }
