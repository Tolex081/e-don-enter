import { useEffect, useMemo, useState } from "react";
import { decodeRequest, type PayRequest } from "../core/request";
import { LIVE } from "../mode";
import { payLink } from "../pay/anomapay";
import { demoSender, OUTCOME_KEY, type DemoOutcome } from "../pay/demo";
import { heard, tell } from "../pay/hints";
import type { PayResult, PayStage } from "../pay/source";
import { showPrice } from "../core/price";
import { load, save } from "../store";
import { Confirm, Icon, money, TopBar, useRepeat } from "./parts";

export function PayScreen({ hash }: { hash: string }) {
  const request = useMemo(() => decodeRequest(hash), [hash]);
  if (!request) return <Stop title="This payment link is not complete" text="Part of it is missing. Ask the shop to send it again, or scan the QR code on the attendant's phone." />;
  return <Pay request={request} />;
}

const Stop = ({ title, text }: { title: string; text: string }) => (
  <><TopBar title={title} /><div className="page"><p className="lead">{text}</p></div></>
);

type Step = { at: "review" } | { at: "working"; stage: PayStage } | { at: "done"; result: PayResult };

function Pay({ request }: { request: PayRequest }) {
  const [step, setStep] = useState<Step>({ at: "review" });
  const [late, setLate] = useState(() => Date.now() > request.expires);
  const [before] = useState(() => load("ede2:sent").some(s => s.address === request.address && s.due === request.due.toString()));
  const price = money(request.due, request.symbol);
  useEffect(() => { if (!late) tell(request.address, "opened"); }, [late, request.address]);

  // A link can be opened long after the sale. If we can't ask, the page works as before.
  const [over, setOver] = useState<"paid" | "cancelled">();
  useRepeat(async () => {
    if (!over) await heard(request.address).then(h => setOver(h.has("paid") ? "paid" : h.has("cancelled") ? "cancelled" : undefined), () => undefined);
  }, 4000);

  const pay = async () => {
    if (Date.now() > request.expires) return setLate(true);
    tell(request.address, "paying");
    setStep({ at: "working", stage: "approve" });
    const result = await demoSender.pay(request, stage => setStep({ at: "working", stage })).catch((): PayResult => "unknown");
    if (result === "sent" || result === "unknown")
      save("ede2:sent", [...load("ede2:sent"), { address: request.address, due: request.due.toString() }]);
    setStep({ at: "done", result });
  };

  if (step.at === "working") return <Working price={price} shop={request.shop} stage={step.stage} />;
  if (step.at === "done" && step.result === "sent")
    return <Stop title={`${price} sent`} text="Now wait for the attendant's screen to turn green. That screen is the proof of payment, not this one." />;
  if (step.at === "done" && step.result === "unknown")
    return (
      <><TopBar title="Don't pay again yet" />
      <div className="page">
        <p className="lead" role="alert">The connection was lost, so we don't know if your {price} was sent. Ask the attendant if it has entered.</p>
        <PayAgain price={price} onYes={pay} />
      </div></>
    );
  if (over === "paid") return <Stop title="This sale is paid" text={`The shop's phone says ${price} has entered, so don't pay again. If that's wrong, ask the shop to start a new sale.`} />;
  if (over === "cancelled") return <Stop title="The shop cancelled this sale" text="Don't pay with this link. If you still want to buy, ask the shop for a new one." />;
  if (late) return <Stop title="This payment link is too old" text="No money left your account. Ask the shop for a new one." />;

  const failed = step.at === "done" ? step.result : undefined;
  return (
    <><TopBar title={`Pay ${request.shop}`}><p className="total">{price}</p>
      {request.price && <p className="lead">This is {showPrice(request.price)} at the shop's rate.</p>}</TopBar>
    <div className="page">
      {failed && (
        <p className="note" role="alert">{failed === "declined"
          ? "You didn't approve the payment. No money left your account."
          : `You don't have enough ${request.symbol} in AnomaPay. No money left your account. Add money, then try again.`}</p>
      )}
      <section aria-labelledby="sees">
        <h2 id="sees">Who can see this payment?</h2>
        <dl className="sees">
          <div><Icon name="eye" /><dt>{request.shop}</dt><dd>That this sale was paid, how much and when. They also see that you opened this page. They don't see your wallet or balance.</dd></div>
          <div className="no"><Icon name="hidden" /><dt>The public</dt><dd>Not who you paid or how much. But adding money to AnomaPay from a wallet is public.</dd></div>
          <div><Icon name="eye" /><dt>AnomaPay</dt><dd>Its services briefly see who paid, who was paid and how much, so they can process it.</dd></div>
        </dl>
      </section>
      {LIVE ? <PayWithAnomaPay request={request} price={price} before={before} onLate={() => setLate(true)} /> : before ? (
        <>
          <p className="note">This phone may have already sent {price} for this sale. Ask the attendant if it has entered.</p>
          <PayAgain price={price} onYes={pay} />
        </>
      ) : <button className="primary" onClick={pay}>{failed ? "Try again" : `Pay ${price} privately`}</button>}
      {!LIVE && <DemoChoices />}
    </div></>
  );
}

/** Real money: AnomaPay's own app takes the payment, so this page never touches the customer's money. */
function PayWithAnomaPay({ request, price, before, onLate }: { request: PayRequest; price: string; before: boolean; onLate: () => void }) {
  const leave = (e: React.MouseEvent) => {
    if (Date.now() > request.expires) { e.preventDefault(); return onLate(); }
    tell(request.address, "paying");
    save("ede2:sent", [...load("ede2:sent"), { address: request.address, due: request.due.toString() }]);
  };
  return (
    <>
      {before && <p className="note">This phone has already opened AnomaPay for this sale. If you paid, don't pay again. Ask the attendant if it has entered.</p>}
      <a className={`button ${before ? "secondary" : "primary"}`} href={payLink(request)} onClick={leave} rel="noreferrer">
        {before ? "Open AnomaPay again" : `Pay ${price} with AnomaPay`}</a>
      <p className="muted">AnomaPay will open with the shop and amount filled in. Check that it says {price} on BNB Chain. It shows any fee before you pay.
        Then wait for the attendant's screen to turn green.</p>
    </>
  );
}

const PayAgain = ({ price, onYes }: { price: string; onYes: () => void }) => (
  <Confirm label="Pay again" yes="Pay again" question={`This sends another ${price}. Only do this if the attendant says nothing has entered.`} onYes={onYes} />
);

const stages: [PayStage, string][] = [
  ["approve", "Approve the payment"], ["protect", "Hide the details from the public"], ["send", "Send it to the shop"],
];

function Working({ price, shop, stage }: { price: string; shop: string; stage: PayStage }) {
  const now = stages.findIndex(([s]) => s === stage);
  return (
    <><TopBar title={`Paying ${shop}`}><p className="total">{price}</p></TopBar>
    <div className="page">
      <ol className="stages">
        {stages.map(([id, text], i) => (
          <li key={id} aria-current={i === now ? "step" : undefined} className={i < now ? "done" : undefined}>
            {text}<span>{i < now ? "Done" : i === now ? "Now" : ""}</span>
          </li>
        ))}
      </ol>
      <p className="lead" role="status">Keep this page open until it finishes.</p>
    </div></>
  );
}

const outcomes: [DemoOutcome, string][] = [
  ["sent", "It works"], ["no-money", "Not enough money"], ["declined", "Customer says no"], ["unknown", "Connection drops"],
];

function DemoChoices() {
  const [chosen, setChosen] = useState(() => localStorage.getItem(OUTCOME_KEY) ?? "sent");
  return (
    <fieldset className="demo-choices">
      <legend>Demo only: what should happen?</legend>
      {outcomes.map(([id, text]) => (
        <label key={id}><input type="radio" name="outcome" checked={chosen === id}
          onChange={() => { localStorage.setItem(OUTCOME_KEY, id); setChosen(id); }} /> {text}</label>
      ))}
    </fieldset>
  );
}
