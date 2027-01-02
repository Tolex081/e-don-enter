import { useState } from "react";
import { checkSale, type Check } from "../core/check";
import { showPrice } from "../core/price";
import type { Sale } from "../core/sync";
import { paymentSource } from "../pay";
import { closeSale, openSale } from "../shop";
import { expectedOf, type Staff } from "../store";
import { announce } from "../voice";
import { money, useRepeat } from "./parts";

const parkedSales = (staff: Staff) => (staff.parked ?? []).map(id => staff.sales.find(s => s.id === id)).filter((s): s is Sale => !!s);

/**
 * Keeps checking the sales left waiting. It runs only between sales: if it spoke while another customer's sale
 * was on the screen, the attendant could think that customer had paid.
 */
export function useParked(staff: Staff) {
  useRepeat(async () => {
    const pairs = parkedSales(staff).filter(s => !s.closed).flatMap(sale => {
      const slot = staff.slots.find(s => s.index === sale.index);
      return slot ? [{ sale, slot }] : [];
    });
    if (pairs.length === 0) return;
    const found = await paymentSource.payments(pairs.map(p => p.slot)).catch(() => null);
    let landed = false;
    pairs.forEach(({ sale }, i) => {
      const check = checkSale(expectedOf(sale), found?.[i] ?? null);
      if (check.kind === "paid") { closeSale(sale, true, check.entered); landed = true; }
      seen.set(sale.id, check);
    });
    tick(n => n + 1);
    if (landed) { navigator.vibrate?.([80, 60, 160]); announce(); }
  }, 3000);
  const [, tick] = useState(0);
}
const seen = new Map<string, Check>();

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** The sales left waiting, or the ones among them that have now been paid. */
export function Parked({ staff, paid = false }: { staff: Staff; paid?: boolean }) {
  const list = parkedSales(staff).filter(s => !!s.closed === paid);
  if (list.length === 0) return null;
  return (
    <section aria-labelledby={paid ? "landed" : "parked"} className={paid ? "parked landed" : "parked"}>
      <h2 id={paid ? "landed" : "parked"}>{!paid ? "Still waiting for money" : list.length > 1 ? "Waiting sales that are now paid" : "A waiting sale is now paid"}</h2>
      <ul className="list">{list.map(sale => {
        const check = seen.get(sale.id), price = money(BigInt(sale.amount), sale.symbol);
        return (
          <li key={sale.id}><button type="button" onClick={() => openSale(sale.id)}>
            <span className="what"><strong>{price}{sale.price && ` (${showPrice(sale.price)})`}</strong><span>Sale {sale.index}, {time(sale.createdAt)}</span></span>
            <span className={`tag ${check?.kind === "short" ? "warn" : check?.kind === "wrong-token" ? "bad" : paid ? "good" : ""}`}>{paid ? "Open"
              : check?.kind === "short" ? `Only ${money(check.entered, sale.symbol)}` : check?.kind === "wrong-token" ? "Wrong token" : check?.kind === "offline" ? "Can't check" : "Waiting"}</span>
          </button></li>
        );
      })}</ul>
    </section>
  );
}
