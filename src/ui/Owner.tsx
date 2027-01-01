import { useMemo, useState } from "react";
import { checkSale, lateAmount, totalEntered, type Payment } from "../core/check";
import { planGather } from "../core/gather";
import { ownerSlot, type WatchSlot } from "../core/keys";
import type { Sale } from "../core/sync";
import { BNB_CHAIN, TOKENS, type Symbol } from "../core/tokens";
import { LIVE } from "../mode";
import { paymentSource } from "../pay";
import { demoGatherFee } from "../pay/demo";
import { addAttendant, createShop, stopAttendant, syncOwner, topUp } from "../shop";
import { BATCH, expectedOf, indexesOf, load, LOW, save, unusedCount, useStored, type Attendant, type Owner } from "../store";
import { showPrice } from "../core/price";
import { useCount } from "./motion";
import { Collect, type Loose } from "./Collect";
import { Day, dayOf, type Taken } from "./Day";
import { Badge, Confirm, Field, money, Qr, TopBar, useRepeat } from "./parts";
import { Prices } from "./Prices";
import { Tabs, type Tab } from "./Tabs";
import { Restore, SaveWords } from "./Words";

const symbols = Object.keys(TOKENS) as Symbol[];
const isToken = (p: Payment, s: Symbol) => p.settled && p.chainId === BNB_CHAIN && p.token.toLowerCase() === TOKENS[s].address;

export function OwnerScreen({ page }: { page: string }) {
  const owner = useStored("ede2:owner");
  if (!owner) return <Setup />;
  return LIVE && !owner.saved ? <SaveWords owner={owner} /> : <Shop owner={owner} page={page} />;
}

function Setup() {
  const [shop, setShop] = useState("");
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);
  const [restoring, setRestoring] = useState(false);
  if (restoring) return <Restore onBack={() => setRestoring(false)} />;
  const create = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!shop.trim() || !name.trim()) return;
    createShop(shop.trim(), name.trim());
  };
  return (
    <>
      <TopBar title="Set up your shop" back="#/" />
      <form className="page" onSubmit={create} noValidate>
        <Field label="Shop name" error={tried && !shop.trim() ? "Type your shop's name." : undefined}>
          <input value={shop} maxLength={40} autoFocus onChange={e => setShop(e.target.value)} />
        </Field>
        <Field label="First attendant's name" error={tried && !name.trim() ? "Type the attendant's name." : undefined}>
          <input value={name} maxLength={40} onChange={e => setName(e.target.value)} />
        </Field>
        <button className="primary" type="submit">Create shop</button>
        {LIVE && <button className="quiet" type="button" onClick={() => setRestoring(true)}>I already have a shop and its 12 words</button>}
      </form>
    </>
  );
}

/** Brings the QR code clear of the bar at the bottom, so it can be scanned at once. */
const show = (box: HTMLDivElement | null) => box?.scrollIntoView({ block: "start" });

type Payments = Map<number, Payment[]>;
type Row = { index: number; who: string; n: number; at: number; sale?: Sale; payments?: Payment[] };

/** Every sale, plus any money that entered at an address with no sale recorded for it. */
function rowsOf(owner: Owner, payments?: Payments): Row[] {
  return owner.attendants.flatMap((a, n) => {
    const known = new Map(a.sales.map(s => [s.index, s]));
    return indexesOf(a).flatMap((index): Row[] => {
      const sale = known.get(index);
      const got = payments?.get(index);
      if (sale) return [{ index, who: a.name, n, at: sale.createdAt, sale, payments: got }];
      return got?.some(p => symbols.some(s => isToken(p, s))) ? [{ index, who: a.name, n, at: got[0]!.at, payments: got }] : [];
    });
  }).sort((x, y) => y.at - x.at);
}

/** Money that is still waiting at the address it was paid to. */
const looseOf = (owner: Owner, payments?: Payments): Loose[] => owner.attendants.flatMap(a => indexesOf(a).flatMap(index =>
  symbols.map(symbol => ({ index, who: a.name, symbol, payments: (payments?.get(index) ?? []).filter(p => isToken(p, symbol) && !p.collected) }))
    .filter(l => l.payments.length > 0)));

function Shop({ owner, page }: { owner: Owner; page: string }) {
  // A new shop opens on its attendants, because nothing can be sold until one is invited.
  const [first] = useState<Tab>(() => (owner.attendants.some(a => a.sales.length > 0) ? "sales" : "staff"));
  const tab = page === "sales" || page === "staff" || page === "prices" ? page : first;
  const [payments, setPayments] = useState<Payments>();
  const [stale, setStale] = useState(false);
  const [slots] = useState(() => new Map<number, WatchSlot>());

  useRepeat(async () => {
    try {
      await syncOwner();
      const all = (load("ede2:owner")?.attendants ?? []).flatMap(indexesOf);
      for (const i of all) if (!slots.has(i)) slots.set(i, ownerSlot(owner.master, i));
      const found = await paymentSource.payments(all.map(i => slots.get(i)!));
      setPayments(new Map(all.map((index, i) => [index, found[i] ?? []])));
      setStale(false);
    } catch { setStale(true); }
  }, 2000);

  const rows = useMemo(() => rowsOf(owner, payments), [owner, payments]);
  const totals = useMemo(() => {
    const every = [...(payments?.values() ?? [])].flat();
    return Object.fromEntries(symbols.map(s => [s, every.filter(p => isToken(p, s)).reduce((sum, p) => sum + p.amount, 0n)])) as Record<Symbol, bigint>;
  }, [payments]);

  const usdt = useCount(totals.USDT), usdc = useCount(totals.USDC);
  const left = (a: Attendant) => unusedCount(a, i => !!payments?.get(i)?.length);
  const taken = rows.map(takenOf);

  return (
    <>
      <TopBar title={owner.shop} back="#/">
        {tab === "sales" && <section className="entered" aria-labelledby="total">
          <h2 id="total">Money entered</h2>
          <p className="total">{money(usdt, "USDT")}</p>
          {totals.USDC > 0n && <p className="total">{money(usdc, "USDC")}</p>}
          <p>Only you can see this total.</p>
          {stale && <p className="note" role="status">Can't check right now. This list may be out of date.</p>}
        </section>}
      </TopBar>
      <div className="page">
        {tab === "sales" && <>
        {LIVE ? <Collect master={owner.master} loose={looseOf(owner, payments)} /> : <Gather payments={payments} stale={stale} />}
        <section aria-labelledby="sales">
          <h2 id="sales">Sales</h2>
          {rows.length === 0
            ? <p className="muted">No sales yet. <a href="#/owner/staff">Invite an attendant</a>, and each sale they start will show here.</p>
            : <ul className="list">{rows.map(r => <SaleRow key={r.index} row={r} />)}</ul>}
        </section>
        {rows.length > 0 && payments && <Day taken={taken} />}
        </>}
        {tab === "staff" && <section aria-labelledby="staff">
          <h2 id="staff">Attendants</h2>
          <ul className="list">{owner.attendants.map((a, n) => <AttendantRow key={a.id} a={a} n={n} left={left(a)} />)}</ul>
          <AddAttendant />
        </section>}
        {tab === "prices" && <Prices pricing={owner.pricing} />}
      </div>
      <Tabs now={tab} calls={{ sales: taken.filter(t => t.look && dayOf(t.at) === dayOf(Date.now())).length, staff: owner.attendants.filter(a => !a.stopped && left(a) <= LOW).length }} />
    </>
  );
}

function Gather({ payments, stale }: { payments?: Payments; stale: boolean }) {
  const gathered = useStored("ede2:gathered");
  const [asking, setAsking] = useState<Symbol>();
  if (!payments) return null;
  const rows = symbols.map(symbol => {
    const done = new Set(gathered.ids);
    const loose = [...payments.values()].flat().filter(p => isToken(p, symbol) && !done.has(p.id));
    return { symbol, balance: BigInt(gathered.balance[symbol]), plan: planGather(loose, demoGatherFee) };
  }).filter(r => r.balance > 0n || r.plan);
  if (rows.length === 0) return null;
  const gather = (symbol: Symbol, ids: string[], net: bigint, balance: bigint) => {
    save("ede2:gathered", { ids: [...gathered.ids, ...ids], balance: { ...gathered.balance, [symbol]: (balance + net).toString() } });
    setAsking(undefined);
  };
  return (
    <section aria-labelledby="gather">
      <h2 id="gather">Ready to spend</h2>
      {rows.map(({ symbol, balance, plan }) => (
        <div className="gather" key={symbol}>
          <p><strong>{money(balance, symbol)}</strong> in your main balance.</p>
          {plan && <p className="muted">{money(plan.gross, symbol)} more is still with the {plan.ids.length === 1 ? "sale" : "sales"} it came from. To spend it, gather it first. There is a fee.</p>}
          {plan && asking !== symbol && <button className="secondary" disabled={stale} onClick={() => setAsking(symbol)}>See the fee for {symbol}</button>}
          {plan && asking === symbol && (
            <div className="confirm" role="group" aria-label={`Gather ${symbol}`}>
              <dl className="sums">
                <div><dt>Money to gather</dt><dd>{money(plan.gross, symbol)}</dd></div>
                <div><dt>Fee (pretend)</dt><dd>{money(plan.fee, symbol)}</dd></div>
                <div><dt>You will have</dt><dd>{money(plan.net, symbol)} more</dd></div>
              </dl>
              {plan.worth === "costly" && <p className="note">The fee takes more than a tenth of this money. It costs less if you wait for more sales.</p>}
              {plan.worth === "pointless" && <p className="note">The fee is as much as the money or more. Wait for more sales.</p>}
              <div className="row">
                <button className="secondary" onClick={() => setAsking(undefined)}>Not now</button>
                <button className="primary" disabled={plan.worth === "pointless" || stale} onClick={() => gather(symbol, plan.ids, plan.net, balance)}>Pay fee and gather</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}

type Said = { tone: "good" | "warn" | "bad" | "plain"; text: string };

function describe({ sale, payments }: Row): Said {
  if (!sale) return { tone: "bad", text: "Entered, but no sale was recorded" };
  if (!payments) return { tone: "plain", text: "Checking" };
  const e = expectedOf(sale);
  const check = checkSale(e, payments);
  const late = lateAmount(e, payments, sale.closed && !sale.closed.paid ? BigInt(sale.closed.seen) : undefined);
  if (late > 0n) return { tone: "warn", text: `${money(late, sale.symbol)} came after the sale was cancelled` };
  if (check.kind === "paid") return check.extra > 0n
    ? { tone: "warn", text: `Paid, with ${money(check.extra, sale.symbol)} extra` } : { tone: "good", text: "Paid" };
  // The two phones disagree. The owner's own check is the one to believe.
  if (sale.closed?.paid) return { tone: "bad", text: "Marked paid, but the full money is not here" };
  if (check.kind === "short") return { tone: "warn", text: `Short: only ${money(check.entered, sale.symbol)} entered` };
  if (check.kind === "wrong-token") return { tone: "bad", text: "Wrong token sent" };
  return { tone: "plain", text: sale.closed ? "Cancelled" : "Waiting" };
}

const sumOf = (row: Row, s: Symbol) => (row.payments ?? []).filter(p => isToken(p, s)).reduce((sum, p) => sum + p.amount, 0n);

function takenOf(row: Row): Taken {
  const { tone } = describe(row);
  return {
    who: row.who, n: row.n, at: row.at, paid: tone === "good", look: tone === "warn" || tone === "bad",
    sums: { USDT: sumOf(row, "USDT"), USDC: sumOf(row, "USDC") }, ...(row.sale?.price && { price: row.sale.price }),
  };
}

function SaleRow({ row }: { row: Row }) {
  const d = describe(row);
  const title = row.sale ? money(BigInt(row.sale.amount), row.sale.symbol)
    : symbols.map(s => [s, sumOf(row, s)] as const)
      .filter(([, n]) => n > 0n).map(([s, n]) => money(n, s)).join(" and ");
  return (
    <li className="sale-row">
      <Badge name={row.who} n={row.n} />
      <span className="what"><strong>{title}{row.sale?.price && ` (${showPrice(row.sale.price)})`}</strong>
        <span className="muted">{row.who}, {new Date(row.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}, sale {row.index}</span></span>
      <span className={`tag ${d.tone}`}>{d.text}</span>
    </li>
  );
}

function AttendantRow({ a, n, left }: { a: Attendant; n: number; left: number }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<boolean>();
  if (a.stopped)
    return (
      <li className="attendant stopped"><div className="who"><Badge name={a.name} n={n} /><div className="what"><strong>{a.name}</strong>
        <span className="muted">Stopped. Their past sales stay in your list.</span></div></div></li>
    );
  const link = `${window.location.origin}${window.location.pathname}#/join/${a.key}`;
  const copy = async () => {
    // Copying is blocked on http:// addresses, so the link is shown to copy by hand instead.
    try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setCopied(false); }
  };
  return (
    <li className="attendant">
      <div className="who"><Badge name={a.name} n={n} /><div className="what"><strong>{a.name}</strong>
        <span className={left <= LOW ? "tag warn" : "muted"}>
          {left === 0 ? `No addresses left. ${a.name} can't start a sale until you add more.`
            : left <= LOW ? `Only ${left} ${left === 1 ? "address" : "addresses"} left. Add more soon.`
            : `${left} addresses left`}</span></div></div>
      <div className="row">
        <button className="secondary" aria-expanded={open} onClick={() => { setOpen(!open); setCopied(undefined); }}>{open ? "Hide QR code" : `Invite ${a.name}`}</button>
        <button className="secondary" onClick={() => topUp(a.id)}>Add {BATCH} addresses</button>
      </div>
      {open && (
        <div className="sent" ref={show}>
          <Qr link={link} label={`QR code for ${a.name} to join`}>{a.name} scans this with their phone's camera</Qr>
          <p>Show or send this only to {a.name}. Anyone who has it can see payments for {a.name}'s sales, but can't spend.</p>
          <button className="secondary" onClick={copy}>Copy link instead</button>
          {copied !== undefined && <p role="status">{copied ? "Link copied." : "Press and hold the link below to copy it."}</p>}
          {copied === false && <input readOnly value={link} aria-label={`Link for ${a.name}`} onFocus={e => e.target.select()} />}
          <p className="muted">If someone else may have this link, make a new one. The old one stops working, and {a.name} joins again.</p>
          <Confirm label="Make a new link" yes="Make a new link" onYes={() => stopAttendant(a.id, true)}
            question={`${a.name}'s phone will stop, and they must scan the new QR code.`} />
        </div>
      )}
      <Confirm label={`Stop ${a.name}`} yes={`Stop ${a.name}`} onYes={() => stopAttendant(a.id)}
        question={`${a.name} can finish the sale on their screen, but can't start another. They will still know about sales they already made. You can't undo this, but you can add them again.`} />
    </li>
  );
}

function AddAttendant() {
  const [name, setName] = useState("");
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addAttendant(name.trim());
    setName("");
  };
  return (
    <form className="add" onSubmit={add}>
      <Field label="Add another attendant"><input value={name} maxLength={40} placeholder="Name" onChange={e => setName(e.target.value)} /></Field>
      <button className="secondary" type="submit" disabled={!name.trim()}>Add</button>
    </form>
  );
}
