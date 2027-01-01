import { LIVE } from "../mode";
import { clearPhone, useStored } from "../store";
import { Covered } from "./Compare";
import { Coin } from "./Entered";
import { Canopy, Logo } from "./Logo";
import { Confirm, Qr } from "./parts";
import { Scene } from "./Scene";

const CODE = "https://github.com/Tolex081/e-don-enter";
const demo = LIVE ? "/demo/" : "#/owner";

const habits = [
  ["Call the owner", "and the customer stands there until someone picks up."],
  ["Trust a screenshot", "and a fake one walks out with the goods."],
  ["Open the owner's account", "and now they can see all the money in it."],
];

function Doors() {
  const owner = useStored("ede2:owner"), staff = useStored("ede2:staff");
  return (
    <div className="stack">
      <a className="button primary" href="#/owner">{owner ? `Open ${owner.shop} as the owner` : "I own the shop"}</a>
      <a className="button staff" href="#/staff">{staff ? `Take a payment as ${staff.name}` : "I'm an attendant"}</a>
      <a className="quiet" href={LIVE ? "/demo/" : "/"}>{LIVE ? "Try it with pretend money first" : "Use real money"}</a>
      {(owner || staff) && (LIVE
        ? <Confirm label="Remove this shop from this phone" yes="Remove it" onYes={clearPhone}
            question={owner ? "You will need your 12 words to get the shop and its money back." : "You will need a new invitation from the owner to take payments again."} />
        : <Confirm label="Clear demo data" yes="Clear it" question="This removes the demo shop, attendants and sales from this phone." onYes={clearPhone} />)}
    </div>
  );
}

export function Home() {
  return (
    <div className="home">
      <Canopy />
      <div className="hero">
        <div className="pitch">
          <Logo enter />
          <h1 lang="pcm">E Don Enter</h1>
          <p className="lead">Your staff can confirm the payment without seeing your money.</p>
          <Doors />
        </div>
        <Scene />
      </div>

      <section className="asks" aria-labelledby="asks">
        <div className="wide">
          <h2 id="asks" lang="pcm">“Oga,<br />e don enter?”</h2>
          <div>
            <p className="lead">The payment alert goes to the owner's phone. But it's the attendant who is facing the customer. So they:</p>
            <dl>{habits.map(([what, then]) => <div key={what}><dt>{what}</dt><dd>{then}</dd></div>)}</dl>
          </div>
        </div>
      </section>

      <section className="wide" aria-labelledby="how">
        <h2 id="how">Now the attendant just looks</h2>
        <ol className="stall">
          <li className="c0">
            <div className="art price"><strong>₦15,000</strong><span>10.80 USDT</span></div>
            <h3>Type the price</h3>
            <p>In naira, or 25 other currencies. The app works out the USDT.</p>
          </li>
          <li className="c2">
            <div className="art"><Qr link="https://e-don-enter.vercel.app/demo/" label="QR code that opens the demo">Scan me to open the demo</Qr></div>
            <h3>The customer scans</h3>
            <p>They see the shop, the amount and who can see what. Then they pay with AnomaPay.</p>
          </li>
          <li className="green">
            <div className="art"><Coin /></div>
            <h3 lang="pcm">E don enter!</h3>
            <p>The phone turns green and says it out loud. Never the amount, because customers can hear.</p>
          </li>
        </ol>
      </section>

      <section className="shade" aria-labelledby="hides">
        <div className="wide">
          <div>
            <h2 id="hides">One sale. Nothing else.</h2>
            <p className="lead">With an ordinary wallet, anyone who can check a payment can also see the shop's balance and every other sale. Switch between them.</p>
            <a href="#/compare">See what this hides</a>
          </div>
          <Covered />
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

      <footer>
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
