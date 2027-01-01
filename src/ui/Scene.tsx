import { useEffect, useState } from "react";
import { Coin, Confetti } from "./Entered";
import { Icon } from "./parts";

const Top = ({ who, children }: { who: string; children: string }) => (
  <div className="mini-top"><span>{who}</span><strong>{children}</strong></div>
);

/** One sale on three phones. The visitor is the customer. Nothing here is sent or saved. */
export function Scene() {
  const [step, setStep] = useState<"ready" | "sending" | "paid">("ready");
  useEffect(() => {
    if (step !== "sending") return;
    const t = window.setTimeout(() => setStep("paid"), 1100);
    return () => window.clearTimeout(t);
  }, [step]);
  const paid = step === "paid";
  return (
    <div className="scene" role="group" aria-label="Try a pretend sale">
      <p><strong>You are the customer. Press Pay.</strong> <span className="muted">It's only pretend.</span></p>
      <div className="phones">
        <div className="phone" data-person="customer">
          <Top who="Customer's phone">Pay Ade Phones</Top>
          <div className="mini">
            <p className="mini-total">12 USDT</p>
            <p>{paid ? "Sent. Look at the attendant's phone." : step === "sending" ? "Hiding the details from the public…" : "₦16,668 at the shop's rate"}</p>
            <button className="primary" disabled={step === "sending"} onClick={() => setStep(paid ? "ready" : "sending")}>
              {paid ? "Play again" : step === "sending" ? "Paying…" : "Pay"}</button>
          </div>
        </div>
        <div className="phone" data-person="staff">
          <Top who="Attendant's phone">Ade Phones</Top>
          <div className={paid ? "mini answer paid" : "mini answer"} role="status">
            {paid && <Confetti />}
            {paid ? <Coin /> : <span className="waits" aria-hidden="true"><i /><i /><i /></span>}
            <p className="mini-big" lang={paid ? "pcm" : undefined}>{paid ? "E don enter!" : "Has it entered?"}</p>
            <p>{paid ? "Release the goods." : "Not yet. Keep the goods."}</p>
          </div>
        </div>
        <div className="phone owner" data-person="owner">
          <Top who="Owner's phone">Money entered</Top>
          <div className="mini">
            <p className="mini-total">{paid ? "354" : "342"} USDT</p>
            <p className="only"><Icon name="hidden" /> Hidden from the attendant</p>
          </div>
        </div>
      </div>
    </div>
  );
}
