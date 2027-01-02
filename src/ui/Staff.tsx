import { useEffect, useMemo, useRef, useState } from "react";
import { parseAmount } from "../core/amount";
import { checkSale, type Check } from "../core/check";
import type { WatchSlot } from "../core/keys";
import { encodeRequest, LINK_LIFE_MS, QR_LIFE_MS } from "../core/request";
import { CURRENCIES, parseRate, rateNow, showPrice, todaysRates, toToken, type Price, type Rates } from "../core/price";
import type { Sale } from "../core/sync";
import { TOKENS, type Symbol } from "../core/tokens";
import { LIVE } from "../mode";
import { paymentSource } from "../pay";
import { demoPay, OFFLINE_KEY } from "../pay/demo";
import { isKey } from "../pay/relay";
import { claimSale, closeSale, freeSlots, joinShop, leaveSale, openSale, parkSale, readInvite, syncStaff } from "../shop";
import { expectedOf, LOW, save, useStored, type Staff } from "../store";
import { announce, getReady, SAYINGS } from "../voice";
import { dayOf } from "./Day";
import { Confirm, Field, Icon, money, Qr, TopBar, useRepeat } from "./parts";
import { Coin, Confetti } from "./Entered";
import { Keypad } from "./Keypad";
import { PictureCode } from "./Pictures";
import { Progress } from "./Progress";
import { Receipt } from "./Receipt";
import { SendLink } from "./SendLink";
import { Parked, useParked } from "./Parked";

type Invite = "looking" | "offline" | "empty" | "stopped" | { shop: string; name: string };

export function Join({ code }: { code: string }) {
  const staff = useStored("ede2:staff");
  const [invite, setInvite] = useState<Invite>("looking");
  const whole = isKey(code);
  // Keeps looking, because the owner's phone may still be sending the details.
  useRepeat(async () => {
    if (!whole || typeof invite === "object") return;
    setInvite(await readInvite(code).then(found => found ?? "empty", () => "offline" as const));
  }, 2000);
  if (!whole)
    return (
      <><TopBar title="This link is not complete" back="#/" />
        <div className="page"><p className="lead">Part of the link is missing. Ask the shop owner to send it again, or scan the QR code on their phone.</p></div></>
    );
  if (invite === "stopped")
    return (
      <><TopBar title="This link has ended" back="#/" />
        <div className="page"><p className="lead">The shop owner has stopped this link. Ask them for a new one.</p></div></>
    );
  if (typeof invite === "string")
    return (
      <><TopBar title="Join a shop" back="#/" />
        <div className="page"><p className="lead" role="status">{
          invite === "looking" ? "Finding the shop…"
          : invite === "offline" ? "Can't connect right now. Check your internet. This page will keep trying."
          : "We can't find this shop yet. Ask the owner to open the app on their phone. This page will keep trying."}</p></div></>
    );
  const join = async () => {
    await joinShop(code, invite);
    // Take the key out of the address bar and browser history.
    window.history.replaceState(null, "", "#/staff");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };
  return (
    <>
      <TopBar title={`Join ${invite.shop}`} back="#/" />
      <div className="page">
        <p className="lead">{invite.name}, the owner has invited you to confirm customer payments at {invite.shop}.</p>
        <dl className="sees">
          <div><Icon name="eye" /><dt>You can see</dt><dd>Payments for the sales you make</dd></div>
          <div className="no"><Icon name="hidden" /><dt>You can't see</dt><dd>The owner's balance or other attendants' sales</dd></div>
          <div className="no"><Icon name="stop" /><dt>You can't do</dt><dd>Spend or move any money</dd></div>
        </dl>
        {staff && staff.key !== code && <p className="note">This phone is set up for {staff.name} at {staff.shop}. Joining will replace that.</p>}
        <button className="primary" onClick={join}>Join the shop</button>
      </div>
    </>
  );
}

export function StaffScreen() {
  const staff = useStored("ede2:staff");
  useRepeat(() => syncStaff().catch(() => undefined), 4000);
  useEffect(() => {
    window.addEventListener("pointerdown", getReady);
    return () => window.removeEventListener("pointerdown", getReady);
  }, []);
  if (!staff)
    return (
      <><TopBar title="Attendant" back="#/" />
        <div className="page">
          <p className="lead">Ask the shop owner to show their QR code for you, then scan it with this phone's camera. They can also send you a link.</p>
          {!LIVE && <a className="button secondary" href="#/owner">Trying the demo? Start as the owner</a>}
        </div></>
    );
  const sale = staff.sales.find(s => s.id === staff.current);
  const slot = sale && staff.slots.find(s => s.index === sale.index);
  if (staff.stopped && !(sale && slot))
    return (
      <><TopBar title={staff.shop} back="#/" />
        <div className="page">
          <p className="lead">The owner has stopped this phone from confirming payments for {staff.shop}.</p>
          <p>If this is a mistake, ask the owner for a new link.</p>
        </div></>
    );
  return sale && slot ? <Watching key={sale.id} sale={sale} slot={slot} shop={staff.shop} /> : <NewSale staff={staff} />;
}

function NewSale({ staff }: { staff: Staff }) {
  useParked(staff);
  const [text, setText] = useState("");
  const [symbol, setSymbol] = useState<Symbol>("USDT");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const free = freeSlots(staff);
  const voice = useStored("ede2:voice");
  const done = staff.sales.filter(s => s.closed?.paid && dayOf(s.createdAt) === dayOf(Date.now()));
  const { pricing } = staff;
  const [inToken, setInToken] = useState(false);
  const [today, setToday] = useState<Rates>();
  const [noRate, setNoRate] = useState(false);
  const local = !!pricing && !inToken;
  useRepeat(async () => {
    if (!pricing || pricing.rate) return;
    await todaysRates().then(r => { setToday(r); setNoRate(false); }, () => { setToday(undefined); setNoRate(true); });
  }, noRate || (pricing && !pricing.rate && !today) ? 5000 : 30 * 60_000);
  const rate = pricing ? rateNow(pricing, today) : null;

  /** What was typed, worked out in the coin the customer will pay with. */
  const read = (): { error: string } | { units: bigint; price?: Price } => {
    const { decimals } = TOKENS[symbol];
    if (!local) {
      const typed = parseAmount(text, decimals);
      return typed.ok ? { units: typed.units } : typed;
    }
    const typed = parseAmount(text, 2, 10_000_000_000n), per = rate && parseRate(rate);
    if (!typed.ok) return typed;
    if (!per) return { error: `There is no rate right now. Type the amount in ${symbol} instead.` };
    const units = toToken(typed.units, per, decimals);
    if (units > 1_000_000n * 10n ** BigInt(decimals)) return { error: "That amount is too large." };
    return { units, price: { code: pricing.code, amount: typed.units.toString() } };
  };
  const now = local && text.trim() ? read() : undefined;

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const parsed = read();
    if ("error" in parsed) return setError(parsed.error);
    setBusy(true);
    try {
      if (!(await claimSale(parsed.units, symbol, parsed.price))) setError("Your private addresses are finished. Ask the owner to add more.");
    } catch {
      setError("Can't start a sale right now. Check your internet, then try again.");
    }
    setBusy(false);
  };

  return (
    <>
      <TopBar title={staff.shop} back="#/" />
      <form className="page" onSubmit={start} noValidate>
        <Parked staff={staff} paid />
        {free.length === 0 ? (
          <p className="lead">You can't start a sale because your private addresses are finished. Ask the owner to add more. They will show here by themselves.</p>
        ) : (
          <>
            <Field label={local ? `How much is the customer paying, in ${CURRENCIES[pricing.code]}?` : "How much is the customer paying?"} error={error}>
              <input className="amount" inputMode="none" autoComplete="off" placeholder="0" autoFocus value={text}
                aria-invalid={!!error} onChange={e => { setText(e.target.value); setError(undefined); }} />
            </Field>
            {pricing && (
              <div className="worth">
                {local && <p role="status">{now && "units" in now
                  ? <><strong>{money(now.units, symbol)}</strong> at {showRate(pricing.code, rate!)}</>
                  : rate ? <>1 {symbol} is {showRate(pricing.code, rate)}{pricing.rate ? ", the owner's rate" : ", today's rate"}</>
                  : noRate ? "Can't get today's rate. You can still type the amount in " + symbol + "." : "Getting today's rate…"}</p>}
                <button type="button" className="quiet" onClick={() => { setInToken(!inToken); setText(""); setError(undefined); }}>
                  {local ? `Type it in ${symbol} instead` : `Type it in ${CURRENCIES[pricing.code]} instead`}</button>
              </div>
            )}
            <fieldset className="choice">
              <legend>Paid in</legend>
              {symbols.map(s => (
                <label key={s}><input type="radio" name="token" checked={symbol === s} onChange={() => setSymbol(s)} /><span>{s}</span></label>
              ))}
            </fieldset>
            <Keypad value={text} onChange={next => { setText(next); setError(undefined); }} />
            <button className="primary" type="submit" disabled={busy}>{busy ? "Starting…" : "Show QR code"}</button>
            {free.length <= LOW && (
              <p className="note">You can start {free.length} more {free.length === 1 ? "sale" : "sales"}. Ask the owner to add more soon.</p>
            )}
          </>
        )}
        <Parked staff={staff} />
        {done.length > 0 && (
          <section aria-labelledby="mine">
            <h2 id="mine">Your sales today</h2>
            <dl className="sums">{symbols.map(s => [s, done.filter(x => x.symbol === s)] as const).filter(([, list]) => list.length > 0).map(([s, list]) => (
              <div key={s}><dt>{list.length} paid</dt><dd>{money(list.reduce((sum, x) => sum + BigInt(x.amount), 0n), s)}</dd></div>))}</dl>
          </section>
        )}
        <fieldset className="choice three">
          <legend>When money enters, this phone says</legend>
          {SAYINGS.map(([id, words]) => (
            <label key={id}><input type="radio" name="voice" checked={voice === id} onChange={() => { save("ede2:voice", id); announce(id); }} /><span>{words}</span></label>
          ))}
        </fieldset>
      </form>
    </>
  );
}

const symbols = Object.keys(TOKENS) as Symbol[];
const showRate = (code: string, rate: string) => showPrice({ code, amount: (parseRate(rate)! / 10_000n).toString() });

type Way = "qr" | "pictures" | "link";
const ways: [Way, string][] = [["qr", "QR code"], ["pictures", "Pictures"], ["link", "Send link"]];

function Watching({ sale, slot, shop }: { sale: Sale; slot: WatchSlot; shop: string }) {
  const expected = useMemo(() => expectedOf(sale), [sale]);
  const [seen, setSeen] = useState<Check>({ kind: "waiting" });
  const [checked, setChecked] = useState<number>();
  // Only money that lands while someone is watching is celebrated, not a sale that is opened again.
  const [fresh] = useState(!sale.closed);
  // Remembered even if the connection drops before the sale is cancelled.
  const entered = useRef(0n);
  const look = async () => {
    const payments = await paymentSource.payments([slot]).then(([p]) => p ?? null, () => null);
    const next = checkSale(expected, payments);
    setSeen(next);
    if (payments) setChecked(Date.now());
    if (next.kind === "short") entered.current = next.entered;
    if (next.kind === "paid" && !sale.closed) {
      closeSale(sale, true, next.entered);
      navigator.vibrate?.([80, 60, 160]);
      announce();
    }
  };
  useRepeat(look, 1500);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [seen.kind]);

  // Money that has entered cannot leave again without the owner, so a later lost
  // connection does not take back a confirmed sale.
  const check: Check = sale.closed?.paid && seen.kind !== "paid"
    ? { kind: "paid", entered: expected.amount, extra: 0n } : seen;

  const finish = () => {
    closeSale(sale, false, entered.current);
    leaveSale();
  };

  // What is still owed, so a customer who paid short is never asked for the full price again.
  const due = check.kind === "short" ? check.remaining : expected.amount;
  // The QR code stops working after a while, so an old photo of it cannot be paid by mistake.
  const [issued, setIssued] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setIssued(Date.now()), QR_LIFE_MS / 3);
    return () => window.clearInterval(t);
  }, []);
  const site = window.location.origin + window.location.pathname;
  const ask = (life: number) => encodeRequest({ address: slot.address, symbol: sale.symbol, due, expires: issued + life, shop, ...(due === expected.amount && sale.price && { price: sale.price }) });
  const request = ask(QR_LIFE_MS), link = site + request;
  const [way, setWay] = useState<Way>("qr");

  const price = money(expected.amount, sale.symbol) + (sale.price ? ` (${showPrice(sale.price)})` : "");
  const says = {
    waiting: { icon: null, big: "Has it entered?", small: `Waiting for ${price}. Don't release the goods yet.` },
    offline: { icon: "offline" as const, big: "Can't check right now", small: "Check your internet. Don't release the goods yet." },
    "wrong-token": { icon: "stop" as const, big: "Wrong token", small: `This is not real ${sale.symbol} on BNB Chain. Don't release the goods.` },
    short: check.kind === "short" ? {
      icon: "short" as const, big: `Only ${money(check.entered, sale.symbol)} entered`,
      small: `${money(check.remaining, sale.symbol)} remaining. Don't release the goods yet.` } : null,
    paid: check.kind === "paid" ? {
      icon: "check" as const, big: "E don enter!",
      small: check.extra > 0n
        ? `${money(check.entered, sale.symbol)} entered. That is ${money(check.extra, sale.symbol)} extra. Tell the owner.`
        : `${price} entered. You can release the goods.` } : null,
  }[check.kind]!;

  return (
    <div className="counter">
      <section className={`sale is-${check.kind}`} aria-label="Payment status">
        {fresh && check.kind === "paid" && <Confetti />}
        <div className="says" role="status" aria-live="assertive">
          {check.kind === "paid" ? <Coin /> : says.icon && <Icon name={says.icon} />}
          <h1 lang={check.kind === "paid" ? "pcm" : undefined}>{says.big}</h1>
          <p>{says.small}</p>
        </div>
        {check.kind !== "paid" && <>
          <fieldset className="choice three ways">
            <legend className="unseen">How will the customer pay?</legend>
            {ways.map(([id, words]) => <label key={id}><input type="radio" name="way" checked={way === id} onChange={() => setWay(id)} /><span>{words}</span></label>)}
          </fieldset>
          {way === "qr" && <Qr link={link} label="QR code for the customer to scan">Customer scans this to pay <strong>{money(due, sale.symbol)}</strong></Qr>}
          {way === "pictures" && <PictureCode request={request} />}
          {way === "link" && <SendLink link={site + ask(LINK_LIFE_MS)} shop={shop}
            price={due === expected.amount && sale.price ? `${showPrice(sale.price)} (${money(due, sale.symbol)})` : money(due, sale.symbol)} />}
        </>}
        {LIVE && check.kind !== "paid" && window.location.hostname === "localhost" &&
          <a className="quiet" href={link} target="_blank" rel="noreferrer">Testing on this computer? Open the customer's page</a>}
        {check.kind === "waiting" && <Progress address={slot.address} since={sale.createdAt} {...(checked && { checked })} />}
        <div className="after">
          {check.kind === "paid"
            ? <><button className="onstate" onClick={finish} autoFocus>New sale</button><Receipt sale={sale} shop={shop} extra={check.extra} /></>
            : <><button className="secondary" onClick={parkSale}>Serve the next customer</button>
              <p className="muted">This sale keeps waiting, and you can open it again.</p>
              <Confirm label="Cancel sale" yes="Cancel sale" onYes={finish}
                question={entered.current > 0n
                  ? `${money(entered.current, sale.symbol)} has already entered. If you cancel, tell the owner to return it.`
                  : "If the customer has already sent the money, only the owner will see it arrive."} /></>}
        </div>
      </section>
      {!LIVE && <DemoCustomer sale={sale} slot={slot} check={check} link={link} />}
    </div>
  );
}

/** Demo only: stands in for the customer's phone. */
function DemoCustomer({ sale, slot, check, link }: { sale: Sale; slot: WatchSlot; check: Check; link: string }) {
  const [sending, setSending] = useState(false);
  const [off, setOff] = useState(() => !!localStorage.getItem(OFFLINE_KEY));
  const amount = BigInt(sale.amount);
  const token = TOKENS[sale.symbol].address;
  const half = 5n * 10n ** 17n;
  const due = check.kind === "short" ? check.remaining : amount;
  const send = async (value: bigint, contract = token) => {
    setSending(true);
    await demoPay(slot.address, contract, value).catch(() => undefined);
    setSending(false);
  };
  return (
    <aside className="demo" aria-label="Demo customer">
      <h2>Act as the customer</h2>
      <p>{sending ? "Pretend payment on its way…" : "Demo only. A real customer pays from their own phone."}</p>
      {check.kind !== "paid" && <a href={link} target="_blank" rel="noreferrer">Open the customer's page in a new tab</a>}
      <div className="demo-buttons">
        <button disabled={sending} onClick={() => send(due)}>Pay {money(due, sale.symbol)}</button>
        {check.kind !== "short" && <button disabled={sending} onClick={() => send((amount * 4n) / 5n)}>Pay {money((amount * 4n) / 5n, sale.symbol)} (short)</button>}
        <button disabled={sending} onClick={() => send(due + half)}>Pay {money(due + half, sale.symbol)} (extra)</button>
        <button disabled={sending} onClick={() => send(amount, "0x" + "ab".repeat(20))}>Send fake {sale.symbol}</button>
        <button aria-pressed={off} onClick={() => {
          if (off) localStorage.removeItem(OFFLINE_KEY); else localStorage.setItem(OFFLINE_KEY, "1");
          setOff(!off);
        }}>{off ? "Turn internet back on" : "Cut the internet"}</button>
      </div>
    </aside>
  );
}


