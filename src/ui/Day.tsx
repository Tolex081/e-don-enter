import { useState } from "react";
import { CURRENCIES, showPrice, type Price } from "../core/price";
import { TOKENS, type Symbol } from "../core/tokens";
import { money } from "./parts";

const symbols = Object.keys(TOKENS) as Symbol[];
export const dayOf = (ms: number) => new Date(ms).toDateString();
export type Taken = { who: string; n: number; at: number; sums: Record<Symbol, bigint>; paid: boolean; look: boolean; price?: Price };

const add = (list: Taken[], s: Symbol) => list.reduce((sum, t) => sum + t.sums[s], 0n);
const total = (list: Taken[]) => symbols.map(s => [s, add(list, s)] as const).filter(([, n]) => n > 0n).map(([s, n]) => money(n, s)).join(" and ") || "0";
const count = (n: number) => `${n} ${n === 1 ? "sale" : "sales"}`;

/** What each attendant brought in on one day, counted from the money itself and not from what their phones say. */
export function Day({ taken }: { taken: Taken[] }) {
  const today = dayOf(Date.now());
  const days = [...new Set([today, ...taken.map(t => dayOf(t.at))])].sort((a, b) => Date.parse(b) - Date.parse(a));
  const [picked, setPicked] = useState(today);
  const i = Math.max(0, days.indexOf(picked)), day = days[i]!;
  const sales = taken.filter(t => dayOf(t.at) === day);
  const withMoney = sales.filter(t => symbols.some(s => t.sums[s] > 0n)), look = sales.filter(t => t.look).length;
  const people = [...new Map(withMoney.map(t => [t.n, t.who]))].sort(([a], [b]) => a - b);
  const codes = [...new Set(withMoney.filter(t => t.paid && t.price).map(t => t.price!.code))];
  const name = new Date(day).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  return (
    <section aria-labelledby="day">
      <h2 id="day">Close of day</h2>
      <p aria-live="polite"><strong>{day === today ? "Today" : name}</strong></p>
      {withMoney.length === 0 ? <p className="muted">No money entered {day === today ? "yet today" : "on this day"}.</p> : (
        <dl className="bands">
          {people.map(([n, who]) => {
            const mine = withMoney.filter(t => t.n === n);
            return <div key={n} className={`band c${n % 5}`}><dt>{who}, {count(mine.length)}</dt><dd>{total(mine)}</dd></div>;
          })}
          <div className="band all"><dt>Total, {count(withMoney.length)}</dt><dd>{total(withMoney)}</dd></div>
          {codes.map(code => {
            const priced = withMoney.filter(t => t.paid && t.price?.code === code);
            return <div key={code} className="priced"><dt>{count(priced.length)} priced in {CURRENCIES[code]}</dt>
              <dd>{showPrice({ code, amount: priced.reduce((sum, t) => sum + BigInt(t.price!.amount), 0n).toString() })}</dd></div>;
          })}
        </dl>
      )}
      {look > 0 && <p className="note">{count(look)} {look === 1 ? "needs" : "need"} a look. See the list above.</p>}
      {days.length > 1 && (
        <div className="row">
          <button className="secondary" disabled={i === days.length - 1} onClick={() => setPicked(days[i + 1]!)}>Earlier day</button>
          <button className="secondary" disabled={i === 0} onClick={() => setPicked(days[i - 1]!)}>Later day</button>
        </div>
      )}
    </section>
  );
}
