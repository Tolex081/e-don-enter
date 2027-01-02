// Other ways to hand over a sale: the picture code, a link that is sent, and serving others while one waits.
// Run: npm run build && node test/walkthrough-ways.mjs [screenshots folder]
import assert from "node:assert/strict";
import { openShop, phones } from "./phones.mjs";

const t = await phones(process.argv[2]);
const { press, ok } = t;
const shot = (p, name) => t.shot(p, name, true);
const way = (p, name) => p.getByLabel(name, { exact: true }).check();
try {
  const { owner, staff, start } = await openShop(t);
  const shown = () => staff.locator(".pics li span").allInnerTexts();
  const tap = async (p, list) => { for (const name of list) await p.locator(".picpad").getByRole("button", { name, exact: true }).click(); };

  await start("12");
  await shot(staff, "70-ways");
  await way(staff, "Pictures");
  await staff.getByText("Keep this on the screen").waitFor();
  await staff.waitForTimeout(1500);
  await shot(staff, "71-pictures");
  const cust = await t.phone();
  await cust.goto(t.base);
  await cust.getByRole("link", { name: "I'm paying with pictures" }).click();
  const pictures = await shown();
  assert.equal(pictures.length, 6);
  await shot(cust, "72-tap");
  await tap(cust, pictures.slice(0, 3));
  await cust.getByRole("button", { name: "Remove the last one" }).click();
  assert.equal(await cust.locator(".slots .full").count(), 2);
  await shot(cust, "73-tapping");
  await tap(cust, pictures.slice(2));
  await cust.getByText("Pay Ade Phones").waitFor();
  await cust.getByText("Who can see this payment?").waitFor();
  await staff.locator(".progress li", { hasText: "Customer opened it" }).getByText("Done").waitFor();
  await press(cust, "Pay 12\u00a0USDT privately");
  await staff.getByText("E don enter!").waitFor();
  await press(staff, "New sale");
  ok("customer taps the six pictures instead of scanning, pays, and the attendant's screen turns green");

  await start("7");
  await way(staff, "Pictures");
  await staff.waitForTimeout(1500);
  const right = await shown(), other = ["bread", "phone"].find(n => n !== right[5]);
  const guess = await t.phone();
  await guess.goto(t.base + "#/pictures");
  await tap(guess, [...right.slice(0, 5), other]);
  await guess.getByText("Finding the sale").waitFor();
  await guess.getByText("We can't find that sale").waitFor();
  await shot(guess, "74-not-found");
  await tap(guess, right);
  await guess.getByText("Pay Ade Phones").waitFor();
  ok("one wrong picture finds nothing, and tapping the right ones afterwards works");

  await way(staff, "Send link");
  await shot(staff, "75-send");
  const whatsapp = new URL(await staff.getByRole("link", { name: "Send on WhatsApp" }).getAttribute("href"));
  assert.equal(whatsapp.origin + whatsapp.pathname, "https://wa.me/");
  const message = whatsapp.searchParams.get("text");
  assert.match(message, /^Demo, pretend money\. Pay Ade Phones 7 USDT privately here: http/);
  const link = message.split("here: ")[1], hours = (Number(link.match(/\/(\d{13})\//)[1]) - Date.now()) / 3600_000;
  assert(hours > 23 && hours <= 24, `link lasts ${hours} hours`);
  await press(staff, "Copy link");
  await staff.getByText(/Link copied|Press and hold/).waitFor();
  await press(staff, "Serve the next customer");
  await staff.getByText("Still waiting for money").waitFor();
  await staff.getByText("7 USDT", { exact: true }).waitFor();
  await start("20");
  await shot(staff, "76-next");
  ok("the sale is sent as a link that lasts a day, and the attendant serves someone else meanwhile");

  const far = await t.phone();
  await far.goto(link);
  await press(far, "Pay 7\u00a0USDT privately");
  await far.getByText("USDT sent").waitFor();
  await staff.waitForTimeout(3500);
  assert.equal(await staff.getByText("E don enter!").count(), 0);
  await staff.getByText("Waiting for 20 USDT").waitFor();
  ok("money for the other sale never makes this customer's screen look paid");

  await press(staff, "Serve the next customer");
  const landed = staff.locator(".landed");
  await landed.getByText("7 USDT", { exact: true }).waitFor();
  await staff.locator(".parked:not(.landed)").getByText("20 USDT", { exact: true }).waitFor();
  await shot(staff, "77-landed");
  await landed.getByRole("button").click();
  await staff.getByText("7 USDT entered. You can release the goods.").waitFor();
  await press(staff, "New sale");
  assert.equal(await landed.count(), 0);
  ok("back at the counter, the attendant is told which waiting sale was paid");

  await staff.reload();
  await staff.locator(".parked").getByRole("button").click();
  await staff.getByText("Waiting for 20 USDT").waitFor();
  const gone = await t.scan(staff);
  await press(staff, "Cancel sale"); await press(staff, "Cancel sale");
  await far.goto("about:blank");
  await far.goto(gone);
  await far.getByText("The shop cancelled this sale").waitFor();
  assert.equal(await far.getByRole("button", { name: /privately/ }).count(), 0);
  await owner.locator(".tabs a", { hasText: "Sales" }).click();
  await owner.getByText("Musa", { exact: false }).first().waitFor();
  ok("a waiting sale survives a reload, and a cancelled one can't be paid from its link");

  await start("3"); await way(staff, "Pictures");
  await guess.goto(t.base + "#/pictures");
  await t.fits({ staff, customer: guess });
  await staff.setViewportSize({ width: 390, height: 844 });
  await way(staff, "Send link");
  await t.fits({ staff });
  t.clean();
} finally { await t.stop(); }
process.exit(0);
