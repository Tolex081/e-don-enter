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
  await t.tab(owner, "Sales");
  await owner.getByText("Wrong token sent").waitFor();
  await owner.waitForFunction(() => JSON.parse(localStorage.getItem("ede2:owner")).attendants[0].sales[3]?.closed, null, { timeout: 8000 });
  ok("fake token goes red, no internet never shows green, and a cancel made offline still reaches the owner");

  await start("25");
  const late = await t.scan(staff);
  await act("Cancel sale");
  await act("Cancel sale");
  await blank.goto("about:blank");
  await blank.goto(late);
  await blank.getByText("The shop cancelled this sale").waitFor();
  // A customer whose page can't hear about the cancel may still pay, and the owner must see that money.
  await blank.route("**/api/read", r => r.abort("internetdisconnected"));
  await blank.reload();
  await press(blank, "Pay 25\u00a0USDT privately");
  await owner.getByText("25 USDT came after the sale was cancelled").waitFor();
  assert.equal(await owner.getByText("Paid", { exact: true }).count(), 2);
  await owner.getByText("Paid, with 0.50 USDT extra").waitFor();
  await t.tab(owner, "Attendants");
  await owner.getByText("15 addresses left").waitFor();
  await t.tab(owner, "Sales");
  await owner.locator(".total", { hasText: "100.50 USDT" }).waitFor();
  await shot(owner, "11-owner", true);
  ok("owner's separate phone shows every sale, the late money, the right total and 15 addresses left");

  const secrets = await owner.evaluate(() => JSON.parse(localStorage.getItem("ede2:owner")).master.slice(2));
  assert(!(await staff.evaluate(() => JSON.stringify({ ...localStorage }))).includes(secrets));
  const stored = JSON.stringify((await t.server.db.execute("SELECT * FROM mail")).rows);
  for (const word of [secrets, "Ade Phones", "Musa", invite.split("/").at(-1)]) assert(!stored.includes(word));
  ok("attendant's phone has no owner's secret, and the relay holds nothing readable");

  await t.fits({ sale: staff, owner });
  await shot(staff, "12-sale-1280");
  t.clean();
} finally { await t.stop(); }
process.exit(0);
