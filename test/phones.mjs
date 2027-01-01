// Starts the real server and gives each person a separate phone: nothing is shared between them.
// Pages use http://shop.test, which browsers treat like a phone on shop Wi-Fi (not a secure address).
import assert from "node:assert/strict";
import jsQR from "jsqr";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { startServer } from "../server/server.mjs";

/** Set SITE=https://... to use a site that is already online instead. */
export async function phones(shots) {
  const server = process.env.SITE ? null : await startServer({ perMinute: 5000, getRates: async () => ({ at: Date.now(), rates: { NGN: 1388.94, GHS: 15.33 } }) });
  const browser = await chromium.launch({ channel: "chrome", args: ["--host-resolver-rules=MAP shop.test 127.0.0.1", "--disable-audio-output"] });
  const origin = process.env.SITE ? new URL(process.env.SITE).href : `http://shop.test:${server.port}/`, base = `${origin}demo/`;
  const problems = [], outside = new Set();
  return {
    base, server,
    async phone(viewport = { width: 390, height: 844 }) {
      const ctx = await browser.newContext({ viewport });
      ctx.on("request", r => { if (!r.url().startsWith(origin) && !/^(data|blob):/.test(r.url())) outside.add(r.url()); });
      if (!process.env.SITE) ctx.setDefaultTimeout(15_000);
      const p = await ctx.newPage();
      p.on("pageerror", e => problems.push(e.message));
      p.on("console", m => { if (m.type() === "error" && !/ERR_INTERNET_DISCONNECTED/.test(m.text())) problems.push(m.text()); });
      return p;
    },
    /** Reads the QR code from a picture of the screen. */
    async scan(p) {
      await p.locator(".qr svg").waitFor();
      const png = PNG.sync.read(await p.locator(".qr > div").screenshot());
      const found = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
      assert(found, "the QR code could not be read");
      return found.data;
    },
    press: (p, name) => p.getByRole("button", { name, exact: true }).click(),
    tab: (p, name) => p.locator(".tabs a", { hasText: name }).click(),
    shot: (p, name, fullPage = false) => shots && p.screenshot({ path: `${shots}/${name}.png`, fullPage }),
    ok: t => console.log("PASS", t),
    async fits(list) {
      for (const [width, height] of [[320, 568], [390, 844], [1280, 800]]) for (const [name, p] of Object.entries(list)) {
        await p.setViewportSize({ width, height });
        const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert(over <= 0, `${name} overflows by ${over}px at ${width}px`);
      }
      console.log("PASS no sideways scrolling at 320, 390 or 1280 pixels");
    },
    clean() {
      assert.deepEqual([...outside], []);
      assert.deepEqual(problems, []);
      console.log("PASS no outside service contacted and no browser errors");
    },
    async stop() { await browser.close(); await server?.close(); },
  };
}

export async function openShop(t) {
  const owner = await t.phone(), staff = await t.phone();
  await owner.goto(t.base + "#/owner");
  await owner.getByLabel("Shop name").fill("Ade Phones");
  await owner.getByLabel("First attendant's name").fill("Musa");
  await t.press(owner, "Create shop");
  await t.press(owner, "Invite Musa");
  const invite = await t.scan(owner);
  await staff.goto(invite);
  await t.press(staff, "Join the shop");
  await staff.getByLabel("How much is the customer paying?").waitFor();
  const start = async (amount, p = staff) => {
    await p.getByLabel("How much is the customer paying?").fill(amount);
    await t.press(p, "Show QR code");
    await p.getByText("Has it entered?").waitFor();
  };
  return { owner, staff, invite, start };
}
