import { useEffect, useState } from "react";
import { CURRENCIES, parseRate, rateNow, showPrice, todaysRates, type Pricing, type Rates } from "../core/price";
import { setPricing } from "../shop";
import { Field } from "./parts";

const show = (code: string, rate: string) => showPrice({ code, amount: (parseRate(rate)! / 10_000n).toString() });

/** The owner picks the money the shop's prices are in. Customers still pay in USDT or USDC. */
export function Prices({ pricing }: { pricing?: Pricing }) {
  const [code, setCode] = useState(pricing?.code ?? "");
  const [own, setOwn] = useState(!!pricing?.rate);
  const [rate, setRate] = useState(pricing?.rate ?? "");
  const [today, setToday] = useState<Rates | null>();
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (code) todaysRates().then(setToday, () => setToday(null));
  }, [code]);
  const live = code ? rateNow({ code }, today ?? undefined) : null;
  const changed = () => { setSaved(false); setError(undefined); };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (code && own && !parseRate(rate)) return setError("Type the rate as a number, like 1,450.");
    setPricing(code ? { code, ...(own && { rate: rate.trim() }) } : undefined);
    setSaved(true);
  };

  return (
    <section aria-labelledby="prices">
      <h2 id="prices">Your prices</h2>
      <p className="muted">Attendants can type prices in your own money. Customers still pay in USDT or USDC, and that is what you receive.</p>
      <form className="prices" onSubmit={save} noValidate>
        <Field label="My prices are in">
          <select value={code} onChange={e => { setCode(e.target.value); setOwn(false); setRate(""); changed(); }}>
            <option value="">USDT or USDC</option>
            {Object.entries(CURRENCIES).map(([c, name]) => <option key={c} value={c}>{name}</option>)}
          </select>
        </Field>
        {code && (
          <>
            <fieldset className="choice">
              <legend>Rate</legend>
              <label><input type="radio" name="rate" checked={!own} onChange={() => { setOwn(false); changed(); }} /><span>Today's rate</span></label>
              <label><input type="radio" name="rate" checked={own} onChange={() => { setOwn(true); setRate(r => r || (live ?? "")); changed(); }} /><span>My own rate</span></label>
            </fieldset>
            {own
              ? <Field label={`1 USDT in ${CURRENCIES[code]}`} error={error}>
                  <input inputMode="decimal" autoComplete="off" value={rate} onChange={e => { setRate(e.target.value); changed(); }} /></Field>
              : <p>{live ? `1 USDT is about ${show(code, live)}. This changes once a day.`
                  : today === null ? "Can't get today's rate right now. You can type your own." : "Getting today's rate…"}{" "}
                  <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">Rates By Exchange Rate API</a></p>}
          </>
        )}
        <button className="secondary" type="submit">Save prices</button>
        {saved && <p role="status">Saved. Your attendants' phones will change in a few seconds.</p>}
      </form>
    </section>
  );
}
