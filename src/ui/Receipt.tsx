import { useState } from "react";
import { showPrice } from "../core/price";
import type { Sale } from "../core/sync";
import { LIVE } from "../mode";
import { money } from "./parts";

const W = 1080, EDGE = 120, RIM = 50, TOOTH = 35;
const big = (px: number) => `800 ${px}px "Ojuju Variable", sans-serif`;
const plain = (px: number, weight = 500) => `${weight} ${px}px "Atkinson Hyperlegible Next Variable", sans-serif`;

/** Draws the receipt on this phone. Nothing is sent anywhere, and it holds no wallet address or balance. */
async function draw(sale: Sale, shop: string, extra: bigint): Promise<{ url: string; file: File }> {
  await Promise.all([big(80), plain(40), plain(40, 700)].map(f => document.fonts.load(f)));
  const when = new Date(sale.createdAt);
  const rows = [
    ["Sale number", String(sale.index)],
    ["Date", when.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })],
    ["Time", when.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })],
    ...(extra > 0n ? [["Extra paid", money(extra, sale.symbol)]] : []),
    ["Paid with", LIVE ? "AnomaPay, privately" : "Pretend money"],
  ] as [string, string][];
  const priced = sale.price ? 80 : 0, top = 350, H = top + 330 + priced + rows.length * 92 + 220, foot = H - RIM - TOOTH;

  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d")!;
  const write = (text: string, x: number, y: number, font: (px: number) => string, px: number, color: string, align: CanvasTextAlign = "left", room = W - 2 * EDGE) => {
    c.fillStyle = color; c.textAlign = align;
    for (c.font = font(px); c.measureText(text).width > room && px > 24; c.font = font(px)) px -= 2;
    c.fillText(text, x, y, room);
  };
  const ink = "#17123f", soft = "#514d78";
  // Paper from a till roll, torn off at the bottom, on a pale counter.
  c.fillStyle = "#dfe4ff"; c.fillRect(0, 0, W, H);
  const teeth = 28, tooth = (W - 2 * RIM) / teeth;
  c.beginPath(); c.moveTo(RIM, RIM); c.lineTo(W - RIM, RIM); c.lineTo(W - RIM, foot);
  for (let i = teeth; i > 0; i--) { c.lineTo(RIM + (i - 0.5) * tooth, foot + TOOTH); c.lineTo(RIM + (i - 1) * tooth, foot); }
  c.closePath();
  c.save();
  c.shadowColor = "rgba(23, 18, 63, 0.2)"; c.shadowBlur = 30; c.shadowOffsetY = 12;
  c.fillStyle = "#fff"; c.fill();
  c.restore();
  c.fillStyle = "#2340e0"; c.fillRect(RIM, RIM, W - 2 * RIM, top - 40 - RIM);
  const colours = ["#d3127a", "#ffc629", "#17c3ce", "#ff8a1f"], lobe = (W - 2 * RIM) / 12;
  for (let i = 0; i < 12; i++) {
    c.fillStyle = colours[i % 4]!;
    c.beginPath(); c.ellipse(RIM + (i + 0.5) * lobe, top - 40, lobe / 2, 48, 0, 0, Math.PI); c.fill();
  }
  write(LIVE ? "Receipt" : "Demo receipt", EDGE, 135, plain, 42, "#fff");
  write(shop, EDGE, 235, big, 88, "#fff");
  write(money(BigInt(sale.amount), sale.symbol), EDGE, top + 170, px => plain(px, 750), 128, ink);
  if (sale.price) write(showPrice(sale.price), EDGE, top + 250, plain, 56, soft);
  let y = top + 250 + priced;
  for (const [name, value] of rows) {
    c.fillStyle = "#d3d7f3"; c.fillRect(EDGE, y, W - 2 * EDGE, 3);
    write(name, EDGE, y + 62, plain, 40, soft, "left", 360);
    write(value, W - EDGE, y + 62, px => plain(px, 700), 40, ink, "right", 520);
    y += 92;
  }
  c.fillStyle = "#d3d7f3"; c.fillRect(EDGE, y, W - 2 * EDGE, 3);
  write(LIVE ? "This is a receipt, not proof of payment." : "Demo only. No real money was paid.", EDGE, y + 75, plain, 36, soft);
  write("Only the shop's own screen can confirm a payment.", EDGE, y + 125, plain, 36, soft);

  const blob = await new Promise<Blob>((yes, no) => canvas.toBlob(b => (b ? yes(b) : no(new Error("No picture"))), "image/png"));
  return { url: canvas.toDataURL("image/png"), file: new File([blob], `receipt-sale-${sale.index}.png`, { type: "image/png" }) };
}

export function Receipt({ sale, shop, extra }: { sale: Sale; shop: string; extra: bigint }) {
  const [made, setMade] = useState<{ url: string; file: File }>();
  const [failed, setFailed] = useState(false);
  if (!made)
    return (
      <>
        <button className="quiet" onClick={() => draw(sale, shop, extra).then(setMade, () => setFailed(true))}>Make a receipt</button>
        {failed && <p role="alert">This phone couldn't make the receipt. Take a screenshot instead.</p>}
      </>
    );
  const canShare = !!navigator.canShare?.({ files: [made.file] });
  return (
    <div className="receipt">
      <img src={made.url} alt={`Receipt from ${shop} for ${money(BigInt(sale.amount), sale.symbol)}, sale ${sale.index}`} />
      {/* Closing the share menu is not a fault, so there is nothing to report. */}
      {canShare && <button className="onstate" onClick={() => void navigator.share({ files: [made.file] }).catch(() => undefined)}>Send receipt</button>}
      <a className={canShare ? "quiet button" : "button onstate"} href={made.url} download={made.file.name}>Save receipt</a>
    </div>
  );
}
