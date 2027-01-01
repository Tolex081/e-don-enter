import { useEffect, useRef, useState } from "react";
import { Coin, Confetti } from "./Entered";
import { Brolly } from "./Goods";
import { calm } from "./motion";
import { Icon, Qr } from "./parts";

const steps = [
  ["Type the price", "₦15,000 on the big keys. The app works out 10.80 USDT."],
  ["Show the code", "The customer scans it with their own phone. This one is real: scan it to open the demo."],
  ["They pay in private", "The customer sees who can see what before paying. Then AnomaPay hides who was paid and how much."],
  ["E don enter!", "The phone turns green and says it out loud. Never the amount, because customers can hear."],
] as const;
const PRICE = "15000";
const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"].slice(0, 11);

/** Types the price by itself, one key at a time. */
function Typing({ on }: { on: boolean }) {
  const [n, setN] = useState(PRICE.length);
  useEffect(() => {
    if (!on || calm()) return setN(PRICE.length);
    setN(0);
    const t = window.setInterval(() => setN(x => (x >= PRICE.length ? x : x + 1)), 330);
    return () => window.clearInterval(t);
  }, [on]);
  const typed = PRICE.slice(0, n);
  return (
    <div className="s-type">
      <p className="s-amount">₦{typed ? Number(typed).toLocaleString("en") : "0"}</p>
      <p className={n === PRICE.length ? "s-worth in" : "s-worth"}>10.80 USDT</p>
      <div className="s-keys">{keys.map(k => <span key={`${k}${k === typed.at(-1) ? n : ""}`} className={n < PRICE.length + 1 && on && k === typed.at(-1) ? "hit" : undefined}>{k}</span>)}<span><Icon name="del" /></span></div>
    </div>
  );
}

/** One phone stays still while the page scrolls, and a whole sale happens on it. */
export function Stage() {
  const [now, setNow] = useState(0);
  const marks = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => {
    const watch = new IntersectionObserver(seen => {
      for (const e of seen) if (e.isIntersecting) setNow(marks.current.indexOf(e.target as HTMLElement));
    }, { rootMargin: "-50% 0px -49.9% 0px" });
    for (const m of marks.current) if (m) watch.observe(m);
    return () => watch.disconnect();
  }, []);
  const place = (i: number) => (i === now ? "screen now" : i < now ? "screen before" : "screen after");
  return (
    <section className="sale-story" aria-labelledby="how" data-step={now}>
      <div className="stage">
        <h2 id="how" className="unseen">How a sale goes</h2>
        <ol className="tells">
          {steps.map(([title, text], i) => (
            <li key={title} className={i === now ? "now" : undefined}><h3 lang={i === 3 ? "pcm" : undefined}>{title}</h3><p>{text}</p></li>
          ))}
        </ol>
        <div className="turns">
          <Brolly style={{ transform: `rotate(${now * 54}deg)` }} />
          {now === 3 && <Confetti />}
          <div className="big-phone" aria-hidden="true">
            <div className="glass">
              <div className={`${place(0)} pink`}><Typing on={now === 0} /></div>
              <div className={`${place(1)} pale`}><p className="s-head">Has it entered?</p><Qr link="https://e-don-enter.vercel.app/demo/" label="">Scan to pay 10.80 USDT</Qr></div>
              <div className={`${place(2)} plain`}><p className="s-pay">Pay Ade Phones</p><p className="s-amount">10.80 USDT</p>
                <ul><li><Icon name="eye" />The shop sees this sale</li><li className="no"><Icon name="hidden" />The public can't see the amount</li><li className="no"><Icon name="hidden" />The shop can't see your balance</li></ul>
                <span className="s-button">Pay privately</span></div>
              <div className={`${place(3)} good`}>{now === 3 && <Coin />}<p className="s-head">E don enter!</p><p>Release the goods.</p></div>
            </div>
          </div>
        </div>
        <div className="lobes" aria-hidden="true">{steps.map(([t], i) => <i key={t} className={i <= now ? "on" : undefined} />)}</div>
      </div>
      {steps.map(([t], i) => <span key={t} className="mark" style={{ top: `${i * 25}%` }} ref={el => { marks.current[i] = el; }} />)}
    </section>
  );
}
