import { useState } from "react";
import type { Payment } from "../core/check";
import type { Symbol } from "../core/tokens";
import { claimLink } from "../pay/anomapay";
import { money } from "./parts";

export type Loose = { index: number; who: string; symbol: Symbol; payments: Payment[] };

/** Real money only. Each sale's money waits at its own address until the owner moves it with AnomaPay. */
export function Collect({ master, loose }: { master: `0x${string}`; loose: Loose[] }) {
  const [open, setOpen] = useState<number>();
  if (loose.length === 0) return null;
  return (
    <section aria-labelledby="collect">
      <h2 id="collect">Ready to collect</h2>
      <p className="muted">Move each sale's money into your own AnomaPay account, where you can spend it.</p>
      <ul className="list">{loose.map(({ index, who, symbol, payments }) => {
        const total = payments.reduce((sum, p) => sum + p.amount, 0n);
        return (
          <li key={`${index}${symbol}`} className="collect">
            <div className="what"><strong>{money(total, symbol)}</strong><span className="muted">{who}</span></div>
            {open !== index ? <button className="secondary" onClick={() => setOpen(index)}>Collect {money(total, symbol)}</button> : (
              <div className="confirm" role="group" aria-label={`Collect ${money(total, symbol)}`}>
                <p>AnomaPay will open. Log in to your own account and accept the money.</p>
                {payments.length > 1 && <p className="note">This sale was paid in {payments.length} parts. AnomaPay may collect only one of them for now. The rest stays here.</p>}
                <p className="note">Don't share the page that opens. Anyone with its link can take this money.</p>
                <div className="row">
                  <button className="secondary" onClick={() => setOpen(undefined)}>Not now</button>
                  <a className="button primary" href={claimLink(master, index)} target="_blank" rel="noreferrer">Open AnomaPay</a>
                </div>
              </div>
            )}
          </li>
        );
      })}</ul>
    </section>
  );
}
