// The attendant's counter: live progress, the spoken alert, receipts and close of day.
// Run: npm run build && node test/walkthrough-counter.mjs [screenshots folder]
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import { openShop, phones } from "./phones.mjs";

const t = await phones(process.argv[2]);
const { press, ok } = t;
const shot = (p, name) => t.shot(p, name, true);
try {
  const { owner, staff, start } = await openShop(t);
  // Write down what the phone would say, instead of saying it.
  await staff.addInitScript(() => { window.__said = []; speechSynthesis.speak = u => window.__said.push(u.text); });
  await staff.getByLabel("How much is the customer paying?").waitFor();
  await staff.reload();
  const said = () => staff.evaluate(() => window.__said);
  const step = text => staff.locator(".progress li", { hasText: text });

  await staff.getByLabel("How much is the customer paying?").waitFor();
  await shot(staff, "60-new-sale");
  const amount = staff.getByLabel("How much is the customer paying?");
  for (const key of ["0", "1", "2", "Point", "Point", "5", "7", "Delete last number"]) await press(staff, key);
  assert.equal(await amount.inputValue(), "12.5");
  await press(staff, "Show QR code");
  await staff.getByText("Waiting for 12.50 USDT").waitFor();
  await press(staff, "Cancel sale"); await press(staff, "Cancel sale");
  ok("big number keys type a price, with one point only");

  await start("12");
  await step("Customer opened it").getByText("Waiting").waitFor();
  const customer = await t.phone();
  await customer.goto(await t.scan(staff));
  await customer.getByText("They also see that you opened this page").waitFor();
  await step("Customer opened it").getByText("Done").waitFor();
  await staff.getByText(/Last checked .*Waiting for 0:\d\d\./).waitFor();
  await shot(staff, "61-progress");
  const fills = await staff.locator(".sale").boundingBox();
  assert.deepEqual([fills.x, fills.width], [0, 390], "the answer must fill the phone from side to side");
  await customer.getByLabel("Customer says no").check();
  await press(customer, "Pay 12\u00a0USDT privately");
  await step("Customer went to pay").getByText("Done").waitFor();
  await customer.getByText("You didn't approve the payment").waitFor();
  await staff.waitForTimeout(3200);
  assert.equal(await staff.getByText("E don enter!").count(), 0);
  assert.deepEqual(await said(), []);
  ok("attendant sees the customer scan and go to pay, but only money turns the screen green");

  await customer.getByLabel("It works").check();
  await press(customer, "Try again");
  await staff.getByText("E don enter!").waitFor();
  assert.equal(await staff.locator(".confetti i").count(), 30);
  await staff.waitForTimeout(350); await t.shot(staff, "66-land");
  await staff.waitForTimeout(450); await t.shot(staff, "67-confetti");
  await staff.waitForTimeout(2700);
  assert.deepEqual(await said(), ["E don enter!"]);
  ok("phone says \"E don enter!\" once, without the amount");

  await press(staff, "Make a receipt");
  await staff.getByAltText("Receipt from Ade Phones for 12\u00a0USDT, sale 2").waitFor();
  await staff.waitForTimeout(800);
  await shot(staff, "62-receipt");
  const [file] = await Promise.all([staff.waitForEvent("download"), staff.getByRole("link", { name: "Save receipt" }).click()]);
  assert.equal(file.suggestedFilename(), "receipt-sale-2.png");
  const path = await file.path(), png = PNG.sync.read(readFileSync(path));
  assert.equal(png.width, 1080);
  if (process.argv[2]) await file.saveAs(`${process.argv[2]}/63-receipt-file.png`);
  ok(`receipt saves as a ${png.width} by ${png.height} picture`);

  await press(staff, "New sale");
  await staff.getByText("Your sales today").waitFor();
  await staff.getByLabel("Nothing").check();
  await start("30");
  await press(staff, "Pay 30 USDT");
  await staff.getByText("E don enter!").waitFor();
  await staff.waitForTimeout(700);
  assert.deepEqual(await said(), ["E don enter!"]);
  await press(staff, "New sale");
  await staff.getByText("2 paid").waitFor();
  await staff.getByText("42 USDT", { exact: true }).waitFor();
  await staff.getByLabel("It has entered").check();
  await staff.waitForFunction(() => window.__said.at(-1) === "It has entered");
  await shot(staff, "64-after-sales");
  ok("attendant can silence or change the voice, and sees today's own total");

  await t.tab(owner, "Sales");
  const day = owner.locator("section", { has: owner.getByRole("heading", { name: "Close of day" }) });
  await day.getByText("Musa, 2 sales").waitFor();
  assert.match(await day.innerText(), /Total, 2 sales\s+42\sUSDT/);
  // Pretend the first sale was yesterday.
  await owner.evaluate(() => {
    const o = JSON.parse(localStorage.getItem("ede2:owner"));
    o.attendants[0].sales[1].createdAt -= 86_400_000;
    localStorage.setItem("ede2:owner", JSON.stringify(o));
  });
  await owner.reload();
  await day.getByText("Musa, 1 sale").waitFor();
  assert.match(await day.innerText(), /30\sUSDT/);
  await shot(owner, "65-day");
  await press(owner, "Earlier day");
  assert.match(await day.innerText(), /Total, 1 sale\s+12\sUSDT/);
  assert(!(await day.innerText()).includes("Today"));
  await press(owner, "Later day");
  await day.getByText("Today").waitFor();
  ok("owner sees each day's money for each attendant");

  await start("5");
  await t.fits({ owner, staff, customer });
  t.clean();
} finally { await t.stop(); }
process.exit(0);
