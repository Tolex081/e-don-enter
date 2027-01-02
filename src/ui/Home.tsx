import { useState } from "react";
import { LIVE } from "../mode";
import { clearPhone, useStored } from "../store";
import { Covered } from "./Compare";
import { Brolly, Good, names } from "./Goods";
import { Canopy, Logo } from "./Logo";
import { Confirm, Icon } from "./parts";
import { useRest } from "./motion";
import { Scene } from "./Scene";
import { Stage } from "./Stage";

const CODE = "https://github.com/Tolex081/e-don-enter";
const demo = LIVE ? "/demo/" : "#/owner";

const Ringing = () => <svg className="rings" viewBox="0 0 64 64" aria-hidden="true"><g className="buzz"><rect x="20" y="8" width="24" height="48" rx="6" fill="var(--ink)" /><rect x="23.500" y="13" width="17" height="36" rx="2" fill="var(--sun)" /><circle cx="32" cy="28" r="5" fill="var(--ink)" /><path d="M25 42a7 7 0 0 1 14 0z" fill="var(--ink)" /></g><path className="waves" d="M12 22q-5 10 0 20M52 22q5 10 0 20" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></svg>;
const Fake = () => <svg className="fake" viewBox="0 0 64 64" aria-hidden="true"><rect x="12" y="6" width="36" height="50" rx="5" fill="#fff" /><path d="M19 17h22M19 25h14" stroke="var(--line)" strokeWidth="4" strokeLinecap="round" /><path d="M21 40l6 6 12-13" fill="none" stroke="var(--ink-2)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><g className="stamp"><circle cx="47" cy="47" r="14" fill="var(--sun)" /><path d="M42 42l10 10M52 42L42 52" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" /></g></svg>;
const Peeking = () => <svg className="peek" viewBox="0 0 64 64" aria-hidden="true"><g fill="#fff"><ellipse cx="19" cy="32" rx="14" ry="17" /><ellipse cx="46" cy="32" rx="14" ry="17" /></g><g className="look" fill="var(--ink)"><circle cx="19" cy="33" r="7" /><circle cx="46" cy="33" r="7" /></g></svg>;
const habits = [
  ["Call the owner", "and the customer stands there until someone picks up.", <Ringing />],
  ["Trust a screenshot", "and a fake one walks out with the goods.", <Fake />],
  ["Open the owner's account", "and now they can see all the money in it.", <Peeking />],
] as const;
const NAME = "E Don Enter";

function Doors() {
  const owner = useStored("ede2:owner"), staff = useStored("ede2:staff");
  return (
    <div className="stack">
      <a className="button primary" href="#/owner">{owner ? `Open ${owner.shop} as the owner` : "I own the shop"}</a>
      <a className="button staff" href="#/staff">{staff ? `Take a payment as ${staff.name}` : "I'm an attendant"}</a>
      <a className="button customer" href="#/pictures">I'm paying with pictures</a>
      <a className="quiet" href={LIVE ? "/demo/" : "/"}>{LIVE ? "Try it with pretend money first" : "Use real money"}</a>
      {(owner || staff) && (LIVE
        ? <Confirm label="Remove this shop from this phone" yes="Remove it" onYes={clearPhone}
            question={owner ? "You will need your 12 words to get the shop and its money back." : "You will need a new invitation from the owner to take payments again."} />
        : <Confirm label="Clear demo data" yes="Clear it" question="This removes the demo shop, attendants and sales from this phone." onYes={clearPhone} />)}
    </div>
  );
}

export function Home() {
  const [still, setStill] = useState(false);
  const [top, topRest] = useRest<HTMLDivElement>(), [shelf, shelfRest] = useRest<HTMLElement>(), [asks, asksRest] = useRest<HTMLElement>(), [end, endRest] = useRest<HTMLElement>();
  return (
    <div className={still ? "home still" : "home"}>
      <div ref={top} className={`top${topRest}`}><Canopy />
      <div className="hero">
        <div className="pitch">
          <Logo enter />
          <h1 lang="pcm" aria-label={NAME}>{NAME.split(" ").map((word, w) => (
            <span key={word} className="word" aria-hidden="true">{[...word].map((letter, i) => <span key={i} style={{ animationDelay: `${250 + (w * 3 + i) * 55}ms` }}>{letter}</span>)}</span>))}</h1>
          <p className="lead">Your staff can confirm the payment without seeing your money.</p>
          <Doors />
        </div>
        <Scene still={still} />
      </div></div>

      <section ref={shelf} className={`market${shelfRest}`} aria-labelledby="market">
        <h2 id="market" className="wide">For every shop that hears <span lang="pcm">“I don send am”</span></h2>
        <div className="shelf" aria-hidden="true"><div className="belt">
          {[...names, ...names, ...names, ...names].map((name, i) => <span key={i} style={{ animationDelay: `${(i % 5) * -0.37}s` }}><Good name={name} /></span>)}
        </div></div>
        <button className="pause" onClick={() => setStill(!still)}><Icon name={still ? "play" : "pause"} />{still ? "Start moving" : "Stop moving"}</button>
      </section>

      <section ref={asks} className={`asks${asksRest}`} aria-labelledby="asks">
        <div className="wide">
          <h2 id="asks" lang="pcm">“Oga,<br />e don enter?”</h2>
          <div>
            <p className="lead">The payment alert goes to the owner's phone. But it's the attendant who is facing the customer. So they:</p>
            <dl>{habits.map(([what, then, art]) => <div key={what} className="pop">{art}<dt>{what}</dt><dd>{then}</dd></div>)}</dl>
          </div>
        </div>
      </section>

      <Stage />

      <section className="shade" aria-labelledby="hides">
        <div className="wide">
          <div>
            <h2 id="hides">One sale. Nothing else.</h2>
            <p className="lead">With an ordinary wallet, anyone who can check a payment can also see the shop's balance and every other sale. Switch between them.</p>
            <a href="#/compare">See what this hides</a>
          </div>
          <Covered shows={!still} />
        </div>
      </section>

      <section className="wide facts" aria-labelledby="anoma">
        <h2 id="anoma">Private because of AnomaPay</h2>
        <div>
          <p className="lead">Every sale gets its own private <a href="https://anomapay.app" target="_blank" rel="noreferrer">AnomaPay</a> address on BNB Chain. The attendant's phone holds keys that can look at its own sales. It never holds a key that can spend.</p>
          <dl>
            <div><dt>You receive USDT or USDC</dt><dd>Prices can be in your own money, but that is what arrives.</dd></div>
            <div><dt>It is new</dt><dd>It hasn't had a security audit, so use small amounts.</dd></div>
            <div><dt>Nothing to install</dt><dd>It opens in the phone's browser.</dd></div>
          </dl>
        </div>
      </section>

      <footer ref={end} className={endRest.trim() || undefined}>
        <Brolly className="brolly spins" />
        <div className="wide">
          <h2>Try it before your next customer</h2>
          <div className="row">
            <a className="button onink" href={demo}>{LIVE ? "Open the demo" : "Start as the owner"}</a>
            <a className="button onink line" href={CODE} target="_blank" rel="noreferrer">Read the code</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
