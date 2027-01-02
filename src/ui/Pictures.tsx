import { useRef, useState } from "react";
import { LENGTH } from "../core/pictures";
import { decodeRequest } from "../core/request";
import { lookUp, offer } from "../pay/pictures";
import { Good, names } from "./Goods";
import { go, TopBar, useRepeat } from "./parts";

/** The attendant's side: six pictures that stand for this sale. */
export function PictureCode({ request }: { request: string }) {
  const [host] = useState(offer);
  const [code, setCode] = useState(host.code);
  const [off, setOff] = useState(false);
  useRepeat(async () => {
    await host.listen(request).then(() => setOff(false), () => setOff(true));
    setCode(host.code());
  }, 1200);
  return (
    <div className="way">
      <p>Customer opens <strong>{window.location.host}{window.location.pathname.replace(/\/$/, "")}</strong>, presses <strong>I'm paying with pictures</strong>, and taps these in order:</p>
      <ol className="pics" aria-label="Picture code">{code.map((n, i) => <li key={`${i}${n}`}><b aria-hidden="true">{i + 1}</b><Good className="pic" name={names[n]!} /><span>{names[n]}</span></li>)}</ol>
      <p className="muted" role="status">{off ? "Can't connect right now, so the pictures won't work yet." : "Keep this on the screen until the customer's page opens. The pictures change every few minutes."}</p>
    </div>
  );
}

/** The customer's side: taps the same pictures, and the payment page opens. */
export function PicturesScreen() {
  const [code, setCode] = useState<number[]>([]);
  const [state, setState] = useState<"typing" | "looking" | "none" | "offline">("typing");
  const busy = useRef(false);
  const tap = async (n: number) => {
    if (busy.current) return;
    const next = state === "typing" ? [...code, n] : [n];
    setCode(next);
    setState("typing");
    if (next.length < LENGTH) return;
    busy.current = true;
    setState("looking");
    const found = await lookUp(next).catch(() => undefined);
    busy.current = false;
    if (found && decodeRequest(found)) return go(found);
    setState(found === undefined ? "offline" : "none");
  };
  const looking = state === "looking";
  return (
    <>
      <TopBar title="Pay with pictures" back="#/">
        <ol className="slots" aria-label="Pictures you have tapped">{Array.from({ length: LENGTH }, (_, i) => {
          const n = code[i];
          return <li key={i} className={n === undefined ? undefined : "full"}>{n === undefined ? <span className="unseen">Empty</span> : <><Good className="pic" name={names[n]!} /><span className="unseen">{names[n]}</span></>}</li>;
        })}</ol>
      </TopBar>
      <div className="page">
        <p className="lead" role="status">{
          looking ? "Finding the sale…"
          : state === "none" ? "We can't find that sale. Look at the attendant's phone again, because the pictures may have changed. Then tap all six."
          : state === "offline" ? "Can't connect right now. Check your internet, then tap the six pictures again."
          : "Tap the same six pictures you see on the attendant's phone, in the same order."}</p>
        <div className="picpad" role="group" aria-label="Pictures">
          {names.map((name, n) => <button key={name} type="button" disabled={looking} onClick={() => void tap(n)}><Good className="pic" name={name} /><span>{name}</span></button>)}
        </div>
        <button className="quiet" type="button" disabled={looking || code.length === 0 || state !== "typing"} onClick={() => setCode(code.slice(0, -1))}>Remove the last one</button>
        <p className="muted">Next you will see the shop and the price. Check them before you pay.</p>
      </div>
    </>
  );
}
