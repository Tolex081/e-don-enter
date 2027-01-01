import { useEffect, useRef, useState } from "react";
import { Coin, Confetti } from "./Entered";
import { Good } from "./Goods";
import { calm, useInView } from "./motion";
import { Icon } from "./parts";

const Top = ({ who, children }: { who: string; children: string }) => (
  <div className="mini-top"><span>{who}</span><strong>{children}</strong></div>
);

/** One sale on three phones. It plays by itself until the visitor takes over as the customer. Nothing is sent or saved. */
export function Scene({ still }: { still: boolean }) {
  const [step, setStep] = useState<"ready" | "sending" | "paid">("ready");
  const [mine, setMine] = useState(calm);
  const [box, inView] = useInView<HTMLDivElement>();
  const phones = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (step !== "sending" && (mine || still || !inView)) return;
    const [next, after] = step === "sending" ? ["paid", 1100] as const : step === "paid" ? ["ready", 5200] as const : ["sending", 2600] as const;
    const t = window.setTimeout(() => setStep(next), after);
    return () => window.clearTimeout(t);
  }, [step, mine, still, inView]);

  // The phones lean a little towards a mouse.
  const lean = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || still || calm()) return;
    const r = e.currentTarget.getBoundingClientRect();
    phones.current?.style.setProperty("--lx", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    phones.current?.style.setProperty("--ly", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  };
  const paid = step === "paid";
  return (
    <div className="scene" role="group" aria-label="Try a pretend sale" ref={box} onPointerMove={lean}
      onPointerEnter={e => e.pointerType === "mouse" && setMine(true)} onFocus={() => setMine(true)}>
      <p><strong>You are the customer. Press Pay.</strong> <span className="muted">It's only pretend.</span></p>
      <div className={mine ? "phones held" : "phones"} data-sale={step} ref={phones}>
        <div className="hang one"><div className="phone" data-person="customer">
          <Top who="Customer's phone">Pay Ade Phones</Top>
          <div className="mini">
            <p className="mini-total">12 USDT</p>
            <p>{paid ? "Sent. Look at the attendant's phone." : step === "sending" ? "Hiding the details…" : "₦16,668 at the shop's rate"}</p>
            <button className="primary" disabled={step === "sending"} onClick={() => { setMine(true); setStep(paid ? "ready" : "sending"); }}>
              {paid ? "Play again" : step === "sending" ? "Paying…" : "Pay"}</button>
          </div>
        </div></div>
        <div className="hang two"><div className="phone" data-person="staff">
          <Top who="Attendant's phone">Ade Phones</Top>
          <div className={paid ? "mini answer paid" : "mini answer"} role={mine ? "status" : undefined}>
            {paid && <Confetti />}
            {paid ? <Coin /> : <span className="waits" aria-hidden="true"><i /><i /><i /></span>}
            <p className="mini-big" lang={paid ? "pcm" : undefined}>{paid ? "E don enter!" : "Has it entered?"}</p>
            <p>{paid ? "Release the goods." : "Not yet. Keep the goods."}</p>
          </div>
        </div></div>
        {/* The money goes one way and the goods come back the other, along the counter. */}
        <div className="counter" aria-hidden="true"><span className="parcel"><span><Good name="bag" /></span></span></div>
        <div className="hang three"><div className="phone owner" data-person="owner">
          <Top who="Owner's phone">Money entered</Top>
          <div className="mini">
            <p className="mini-total" key={String(paid)}>{paid ? "354" : "342"} USDT</p>
            <p className="only"><Icon name="hidden" /> Hidden from the attendant</p>
          </div>
        </div></div>
        {step === "sending" && <span className="flight" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="31" fill="var(--sun)" /><circle cx="32" cy="32" r="24" fill="none" stroke="var(--ink)" strokeOpacity="0.2" strokeWidth="3" /></svg></span>}
      </div>
    </div>
  );
}
