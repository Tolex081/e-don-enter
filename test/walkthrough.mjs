// The shop's side on separate phones. Run: npm run build && node test/walkthrough.mjs [screenshots folder]
import assert from "node:assert/strict";
import { openShop, phones } from "./phones.mjs";

const t = await phones(process.argv[2]);
const { press, ok, shot } = t;
try {
  const blank = await t.phone();
  await blank.goto(t.base + "#/owner");
  await press(blank, "Create shop");
  await blank.getByText("Type your shop's name.").waitFor();

  const { owner, staff, invite, start } = await openShop(t);
  await shot(owner, "02-invite", true);
  ok(`attendant joins from another phone by scanning a ${invite.length}-character QR code`);
  assert(!staff.url().includes("join"));
  await blank.goto("about:blank");
  await blank.goto(invite.slice(0, -5));
  await blank.getByText("This link is not complete").waitFor();
  await blank.goto("about:blank");
  await blank.goto(invite.slice(0, -5) + "AAAAA");
  await blank.getByText("We can't find this shop yet").waitFor();
  ok("cut and wrong links are refused");
  await press(owner, "Copy link instead");
  assert.equal(await owner.getByLabel("Link for Musa").inputValue(), invite);
  ok("the link can be copied by hand where phones block copying");

  const status = staff.getByRole("status");
  const act = name => press(staff, name);
  await press(staff, "Show QR code");
  await staff.getByText("Type the amount first.").waitFor();

  await start("25");
  await act("Pay 25 USDT");
  await status.getByText("E don enter!").waitFor();
  await staff.context().setOffline(true);
  await staff.waitForTimeout(2000);
  assert(await status.getByText("E don enter!").isVisible());
  await staff.context().setOffline(false);
  ok("exact payment goes green and stays green if the internet drops later");
  await act("New sale");

  await start("25");
  await act("Pay 20 USDT (short)");
  await status.getByText("Only 20 USDT entered").waitFor();
  assert.equal(await staff.getByText("E don enter!").count(), 0);
  assert.match(await t.scan(staff), /\/USDT\/5000000000000000000\//);
  await act("Pay 5 USDT");
  await status.getByText("E don enter!").waitFor();
  ok("short payment stays amber, its QR code asks only for the rest, then it goes green");
  await act("New sale");

  await start("25");
  await act("Pay 25.50 USDT (extra)");
  await status.getByText("0.50 USDT extra").waitFor();
  ok("extra payment tells the attendant");
  await act("New sale");

  await start("25");
  await act("Send fake USDT");
  await status.getByText("Wrong token").waitFor();
  await staff.context().setOffline(true);
  await status.getByText("Can't check right now").waitFor();
  await act("Cancel sale");
  await act("Cancel sale");
  await staff.getByLabel("How much is the customer paying?").fill("9");
  await press(staff, "Show QR code");
  await staff.getByText("Can't start a sale right now").waitFor();
  await shot(staff, "03-offline-start");
  await staff.context().setOffline(false);
  await owner.getByText("Wrong token sent").waitFor();
  await owner.waitForFunction(() => JSON.parse(localStorage.getItem("ede2:owner")).attendants[0].sales[3]?.closed, null, { timeout: 8000 });
  ok("fake token goes red, no internet never shows green, and a cancel made offline still reaches the owner");

  await start("25");
  const late = await t.scan(staff);
  await act("Cancel sale");
  await act("Cancel sale");
  await blank.goto("about:blank");
  await blank.goto(late);
  await press(blank, "Pay 25\u00a0USDT privately");
  await owner.getByText("25 USDT came after the sale was cancelled").waitFor();
  assert.equal(await owner.getByText("Paid", { exact: true }).count(), 2);
  await owner.getByText("Paid, with 0.50 USDT extra").waitFor();
  await owner.getByText("15 addresses left").waitFor();
  await owner.locator(".total", { hasText: "100.50 USDT" }).waitFor();
  await shot(owner, "11-owner", true);
  ok("owner's separate phone shows every sale, the late money, the right total and 15 addresses left");

  const secrets = await owner.evaluate(() => JSON.parse(localStorage.getItem("ede2:owner")).master.slice(2));
  assert(!(await staff.evaluate(() => JSON.stringify({ ...localStorage }))).includes(secrets));
  const stored = JSON.stringify((await t.server.db.execute("SELECT * FROM mail")).rows);
  for (const word of [secrets, "Ade Phones", "Musa", invite.split("/").at(-1)]) assert(!stored.includes(word));
  ok("attendant's phone has no owner's secret, and the relay holds nothing readable");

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
  await owner.getByText("No addresses left").waitFor();
  await press(owner, "Add 20 addresses");
  await second.waitForTimeout(5000);
  await start("1,000", second);
  ok("running out blocks new sales, and new addresses reach the attendant by themselves");

  await t.fits({ sale: second, owner });
  await shot(second, "12-sale-1280");
  t.clean();
} finally { await t.stop(); }
process.exit(0);
