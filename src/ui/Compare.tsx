import { useEffect, useState } from "react";
import { calm, useInView } from "./motion";
import { Icon, TopBar } from "./parts";

// Made-up figures. An ordinary wallet really does show all of this to anyone who has its address.
const rows = [
  { what: "This sale", plain: "25 USDT from 0x8f3c…21Ad", ours: "25 USDT entered", open: true },
  { what: "The shop's balance", plain: "4,812.50 USDT" },
  { what: "The shop's other sales today", plain: "140 USDT, 62.50 USDT, 310 USDT and 9 more" },
  { what: "The customer's balance", plain: "1,906.20 USDT" },
  { what: "What else the customer paid for", plain: "37 payments since March" },
];

const sides = [["plain", "Ordinary wallet"], ["ours", "E Don Enter"]] as const;

/** The switch and the list, used here and on the home page. */
export function Covered({ onSide, shows }: { onSide?: (covered: boolean) => void; shows?: boolean }) {
  const [side, setSide] = useState<"plain" | "ours">("plain");
  const covered = side === "ours";
  // On the home page it makes the switch once by itself, unless the visitor got there first.
  const [touched, setTouched] = useState(false);
  const [box, inView] = useInView<HTMLDivElement>("-35% 0px");
  useEffect(() => {
    if (!shows || touched || !inView || calm()) return;
    const t = window.setTimeout(() => { setTouched(true); setSide("ours"); }, 1800);
    return () => window.clearTimeout(t);
  }, [shows, touched, inView]);
  return (
    <div className="switch" ref={box}>
        <fieldset className="choice">
          <legend>The customer paid with</legend>
          {sides.map(([id, text]) => (
            <label key={id}><input type="radio" name="side" checked={side === id} onChange={() => { setTouched(true); setSide(id); onSide?.(id === "ours"); }} /><span>{text}</span></label>
          ))}
        </fieldset>
        <section className="compare" aria-live="polite">
          <h3>{covered ? "Your attendant sees one thing" : "Your attendant sees everything"}</h3>
          <dl className={covered ? "leaks covered" : "leaks"}>
            {rows.map(r => {
              const hidden = covered && !r.open;
              return (
                <div key={r.what} className={hidden ? "no" : undefined}>
                  <Icon name={hidden ? "hidden" : "eye"} />
                  <dt>{r.what}</dt>
                  <dd>{hidden ? "Hidden" : covered ? r.ours : r.plain}</dd>
                </div>
              );
            })}
          </dl>
          <p className="muted">These figures are examples.</p>
        </section>
    </div>
  );
}

export function Compare() {
  const [covered, setCovered] = useState(false);
  return (
    <>
      <TopBar title="What can your attendant see?" back="#/" />
      <div className="page">
        <p className="lead">A customer pays your shop 25 USDT, and your attendant checks if it entered.</p>
        <Covered onSide={setCovered} />
        <p>{covered
          ? "The public can't see who was paid or how much either. AnomaPay seals those details, and your attendant's phone can only open the sales it makes."
          : "So can anyone else with the shop's address: other customers, competitors, strangers. Ordinary payments on BNB Chain stay public for good."}</p>
        {covered && <p className="muted">AnomaPay's own services briefly see a payment to process it. Adding money to AnomaPay from an ordinary wallet is public.</p>}
        <a className="button primary" href="#/">{covered ? "Set up a shop" : "Go back"}</a>
      </div>
    </>
  );
}
