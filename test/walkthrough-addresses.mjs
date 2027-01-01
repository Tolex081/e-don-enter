// Who gets which payment address: two phones at once, a dishonest attendant, and running out.
// Run: npm run build && node test/walkthrough-addresses.mjs [screenshots folder]
import assert from "node:assert/strict";
import { openShop, phones } from "./phones.mjs";

const t = await phones(process.argv[2]);
const { press, shot, ok } = t;
try {
  const { owner, staff, invite, start } = await openShop(t);
  const blank = await t.phone();

  // Two phones with the same link, starting at the same moment.
  const second = await t.phone();
  await second.goto(invite);
  await press(second, "Join the shop");
  for (const p of [staff, second]) await p.getByLabel("How much is the customer paying?").fill("7");
  await Promise.all([staff, second].map(p => press(p, "Show QR code")));
  await Promise.all([staff, second].map(p => p.getByText("Has it entered?").waitFor()));
  const [a, b] = await Promise.all([staff, second].map(t.scan));
  const paysTo = link => link.split("#/pay/")[1].split("/")[0];
  assert.notEqual(paysTo(a), paysTo(b));
  await press(second, "Pay 7 USDT");
  await second.getByText("E don enter!").waitFor();
  await staff.waitForTimeout(2000);
  assert.equal(await staff.getByText("E don enter!").count(), 0);
  ok("two phones starting together get different addresses, and one payment turns only one green");
  await press(second, "New sale");

  // A dishonest attendant takes money without recording the sale.
  await second.evaluate(() => { window.__slot = JSON.parse(localStorage.getItem("ede2:staff")).slots.at(-1).address; });
  const hidden = await second.evaluate(() => window.__slot);
  await blank.goto("about:blank");
  await blank.goto(`${t.base}#/pay/${hidden}/USDT/3000000000000000000/${Date.now() + 600000}/Ade%20Phones`);
  await press(blank, "Pay 3\u00a0USDT privately");
  await t.tab(owner, "Sales");
  await owner.getByText("Entered, but no sale was recorded").waitFor();
  await shot(owner, "12-unrecorded", true);
  ok("owner sees money that entered with no sale recorded");

  // Use up the rest, then top up. The address with the hidden money must never start a sale.
  const finished = second.getByText("private addresses are finished");
  for (let n = 0; ; n++) {
    assert(n < 20);
    await second.getByLabel("How much is the customer paying?").fill("1");
    await press(second, "Show QR code");
    await second.getByText("Has it entered?").or(finished).first().waitFor();
    if (await finished.count()) break;
    assert.notEqual((await t.scan(second)).split("/")[5], hidden);
    await press(second, "Cancel sale");
    await press(second, "Cancel sale");
    await second.getByLabel("How much is the customer paying?").waitFor();
  }
  ok("a sale never starts on an address that already has money");
  await owner.locator(".tabs a", { hasText: "Attendants" }).locator("b").waitFor();
  await t.tab(owner, "Attendants");
  await owner.getByText("No addresses left").waitFor();
  await press(owner, "Add 20 addresses");
  await second.waitForTimeout(5000);
  await start("1,000", second);
  ok("running out blocks new sales, and new addresses reach the attendant by themselves");

  await t.fits({ sale: second, owner });
  t.clean();
} finally { await t.stop(); }
process.exit(0);
