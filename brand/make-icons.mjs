// Draws every icon and the share picture from public/icon.svg. Run: node brand/make-icons.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
const at = f => new URL(`../${f}`, import.meta.url), svg = readFileSync(at("public/icon.svg"), "utf8");
const square = svg.replace(' rx="15"', ""); // Phones round the corners themselves.
const font = f => readFileSync(at(`node_modules/@fontsource-variable/${f}`)).toString("base64");
const browser = await chromium.launch({ channel: "chrome" });
async function draw(html, width, height, file) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ omitBackground: true, ...(file && { path: at(`public/${file}`).pathname.replace(/^\/([A-Z]:)/i, "$1") }) });
  await page.close();
  return png;
}
const sized = (s, n) => s.replace("<svg ", `<svg width="${n}" height="${n}" `);
await draw(sized(square, 180), 180, 180, "apple-touch-icon.png");
await draw(sized(svg, 192), 192, 192, "icon-192.png");
await draw(sized(svg, 512), 512, 512, "icon-512.png");
await draw(`<div style="background:#2340e0;padding:51px">${sized(square, 410)}</div>`, 512, 512, "icon-maskable.png");
// An .ico file is a short header followed by the pictures.
const small = await Promise.all([16, 32, 48].map(async n => [n, await draw(sized(svg, n), n, n)]));
const head = Buffer.alloc(6 + 16 * small.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(small.length, 4);
let from = head.length;
small.forEach(([n, png], i) => { const o = 6 + 16 * i; head[o] = n; head[o + 1] = n; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(png.length, o + 8); head.writeUInt32LE(from, o + 12); from += png.length; });
writeFileSync(at("public/favicon.ico"), Buffer.concat([head, ...small.map(([, png]) => png)]));

const colours = ["#ff8a1f", "#d3127a", "#ffc629", "#17c3ce", "#2340e0"];
const canopy = colours.map((c, i) => { const x = i * 80, b = v => 200 + (v - 200) * 0.86; return `<path fill="${c}" d="M200 -70Q${b(x)} 0 ${x} 168a40 30 0 0 0 80 0Q${b(x + 80)} 0 200 -70z"/>`; }).join("");
await draw(`<style>@font-face{font-family:Oj;src:url(data:font/woff2;base64,${font("ojuju/files/ojuju-latin-wght-normal.woff2")});font-weight:200 800}
@font-face{font-family:At;src:url(data:font/woff2;base64,${font("atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2")});font-weight:200 800}
body{width:1200px;height:630px;background:#fff;color:#17123f;position:relative;overflow:hidden}</style>
<svg viewBox="0 0 400 200" width="1200" height="270" preserveAspectRatio="xMidYMax slice">${canopy}</svg>
<div style="position:absolute;left:80px;top:330px;display:flex;gap:44px;align-items:center">${sized(svg, 210)}<div>
<div style="font:800 108px/1 Oj">E Don Enter</div><div style="font:450 38px/1.35 At;margin-top:18px;max-width:720px">Your staff can confirm the payment without seeing your money.</div></div></div>`, 1200, 630, "share.png");
await browser.close();
